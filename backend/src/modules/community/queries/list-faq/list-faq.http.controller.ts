import { type Request, type Response } from "express";
import { toFaqEntryResponse } from "../../community.response";
import { CommunityRepository } from "../../database/community.repository";
import { FaqRepository } from "../../database/faq.repository";
import { CommunityNotFoundError, NotCommunityMemberError } from "../../domain/community.errors";
import { ListFaqUseCase } from "./list-faq.use-case";

const listFaqUseCase = new ListFaqUseCase(new CommunityRepository(), new FaqRepository());

export const listFaqHandler = async (req: Request, res: Response) => {
  // `requireAuth` guarantees `identityId` is set; guard defensively in case it is mounted without it.
  const identityId = req.identityId;
  if (!identityId) {
    res.status(401).json({ error: "Token manquant" });
    return;
  }

  try {
    const entries = await listFaqUseCase.execute({
      communityId: String(req.params.id),
      userId: identityId,
    });
    res.status(200).json({ entries: entries.map(toFaqEntryResponse) });
  } catch (error) {
    if (error instanceof CommunityNotFoundError) {
      res.status(404).json({ error: error.message });
      return;
    }
    if (error instanceof NotCommunityMemberError) {
      res.status(403).json({ error: error.message });
      return;
    }
    console.error("[list-faq] erreur inattendue :", error);
    res.status(500).json({ error: "Une erreur inattendue s'est produite" });
  }
};
