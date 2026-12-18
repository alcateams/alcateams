import { type Request, type Response } from "express";
import { toFaqEntryResponse } from "../../community.response";
import { CommunityRepository } from "../../database/community.repository";
import { FaqRepository } from "../../database/faq.repository";
import {
  CommunityNotFoundError,
  FaqEntryNotFoundError,
  NotCommunityMemberError,
  NotCommunityModeratorError,
} from "../../domain/community.errors";
import { createFaqIndexer } from "../../provider/search-engine";
import { faqEntryDto } from "./manage-faq.request.dto";
import { ManageFaqUseCase } from "./manage-faq.use-case";

const manageFaqUseCase = new ManageFaqUseCase(
  new CommunityRepository(),
  new FaqRepository(),
  createFaqIndexer(),
);

const handle =
  (action: (req: Request, userId: string, res: Response) => Promise<void>) =>
  async (req: Request, res: Response): Promise<void> => {
    // `requireAuth` guarantees `identityId` is set; guard defensively in case it is mounted without it.
    const identityId = req.identityId;
    if (!identityId) {
      res.status(401).json({ error: "Token manquant" });
      return;
    }

    try {
      await action(req, identityId, res);
    } catch (error) {
      if (error instanceof CommunityNotFoundError || error instanceof FaqEntryNotFoundError) {
        res.status(404).json({ error: error.message });
        return;
      }
      if (error instanceof NotCommunityMemberError || error instanceof NotCommunityModeratorError) {
        res.status(403).json({ error: error.message });
        return;
      }
      console.error("[manage-faq] erreur inattendue :", error);
      res.status(500).json({ error: "Une erreur inattendue s'est produite" });
    }
  };

/** Validates the body; answers 400 and returns `null` when invalid. */
function parseBody(req: Request, res: Response) {
  const validation = faqEntryDto.safeParse(req.body ?? {});
  if (!validation.success) {
    res.status(400).json({ error: validation.error.flatten().fieldErrors });
    return null;
  }
  return validation.data;
}

export const createFaqEntryHandler = handle(async (req, userId, res) => {
  const content = parseBody(req, res);
  if (!content) return;
  const entry = await manageFaqUseCase.create({
    communityId: String(req.params.id),
    userId,
    ...content,
  });
  res.status(201).json(toFaqEntryResponse(entry));
});

export const updateFaqEntryHandler = handle(async (req, userId, res) => {
  const content = parseBody(req, res);
  if (!content) return;
  const entry = await manageFaqUseCase.update({
    communityId: String(req.params.id),
    entryId: String(req.params.entryId),
    userId,
    ...content,
  });
  res.status(200).json(toFaqEntryResponse(entry));
});

export const deleteFaqEntryHandler = handle(async (req, userId, res) => {
  await manageFaqUseCase.delete({
    communityId: String(req.params.id),
    entryId: String(req.params.entryId),
    userId,
  });
  res.status(204).end();
});
