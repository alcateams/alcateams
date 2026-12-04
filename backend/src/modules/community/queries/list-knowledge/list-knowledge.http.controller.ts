import { type Request, type Response } from "express";
import { toKnowledgeEntryResponse } from "../../community.response";
import { CommunityRepository } from "../../database/community.repository";
import { MessageRepository } from "../../database/message.repository";
import { CommunityNotFoundError, NotCommunityMemberError } from "../../domain/community.errors";
import { ListKnowledgeUseCase } from "./list-knowledge.use-case";

const listKnowledgeUseCase = new ListKnowledgeUseCase(
  new CommunityRepository(),
  new MessageRepository(),
);

export const listKnowledgeHandler = async (req: Request, res: Response) => {
  // `requireAuth` guarantees `identityId` is set; guard defensively in case it is mounted without it.
  const identityId = req.identityId;
  if (!identityId) {
    res.status(401).json({ error: "Token manquant" });
    return;
  }

  try {
    const entries = await listKnowledgeUseCase.execute({
      communityId: String(req.params.id),
      userId: identityId,
    });
    res.status(200).json({ entries: entries.map(toKnowledgeEntryResponse) });
  } catch (error) {
    if (error instanceof CommunityNotFoundError) {
      res.status(404).json({ error: error.message });
      return;
    }
    if (error instanceof NotCommunityMemberError) {
      res.status(403).json({ error: error.message });
      return;
    }
    console.error("[list-knowledge] erreur inattendue :", error);
    res.status(500).json({ error: "Une erreur inattendue s'est produite" });
  }
};
