import { type Request, type Response } from "express";
import { toMessageResponse } from "../../community.response";
import { CommunityRepository } from "../../database/community.repository";
import { MessageRepository } from "../../database/message.repository";
import {
  CommunityNotFoundError,
  MessageNotFoundError,
  NotCommunityMemberError,
} from "../../domain/community.errors";
import { createMessageIndexer } from "../../provider/search-engine";
import { pinMessageDto } from "./pin-message.request.dto";
import { PinMessageUseCase } from "./pin-message.use-case";

const pinMessageUseCase = new PinMessageUseCase(
  new CommunityRepository(),
  new MessageRepository(),
  createMessageIndexer(),
);

const handle =
  (pinned: boolean) =>
  async (req: Request, res: Response): Promise<void> => {
    // DELETE has no body: only pinning can retag.
    const validation = pinMessageDto.safeParse(pinned ? (req.body ?? {}) : {});
    if (!validation.success) {
      res.status(400).json({ error: validation.error.flatten().fieldErrors });
      return;
    }

    // `requireAuth` guarantees `identityId` is set; guard defensively in case it is mounted without it.
    const identityId = req.identityId;
    if (!identityId) {
      res.status(401).json({ error: "Token manquant" });
      return;
    }

    try {
      const { message } = await pinMessageUseCase.execute({
        communityId: String(req.params.id),
        messageId: String(req.params.messageId),
        userId: identityId,
        pinned,
        tags: validation.data.tags,
      });
      res.status(200).json(toMessageResponse(message));
    } catch (error) {
      if (error instanceof CommunityNotFoundError || error instanceof MessageNotFoundError) {
        res.status(404).json({ error: error.message });
        return;
      }
      if (error instanceof NotCommunityMemberError) {
        res.status(403).json({ error: error.message });
        return;
      }
      console.error("[pin-message] erreur inattendue :", error);
      res.status(500).json({ error: "Une erreur inattendue s'est produite" });
    }
  };

export const pinMessageHandler = handle(true);
export const unpinMessageHandler = handle(false);
