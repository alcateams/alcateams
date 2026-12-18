import { type Request, type Response } from "express";
import { toMessageResponse } from "../../community.response";
import { CommunityRepository } from "../../database/community.repository";
import { MessageRepository } from "../../database/message.repository";
import {
  CommunityNotFoundError,
  NotCommunityMemberError,
  NotSubGroupMemberError,
  SubGroupNotFoundError,
} from "../../domain/community.errors";
import { FileStorageFailedError } from "../../provider/file-storage.errors";
import type { IncomingFile } from "../../provider/file-storage.port";
import { RainbowFileStorageProvider } from "../../provider/rainbow-file-storage.adapter";
import { createMessageIndexer } from "../../provider/search-engine";
import { RainbowMessagingProvider } from "../../provider/rainbow-messaging-provider.adapter";
import { sendMessageDto } from "./send-message.request.dto";
import { SendMessageUseCase } from "./send-message.use-case";

const sendMessageUseCase = new SendMessageUseCase(
  new CommunityRepository(),
  new MessageRepository(),
  new RainbowMessagingProvider(),
  createMessageIndexer(),
  new RainbowFileStorageProvider(),
);

const MAX_FILENAME_LENGTH = 255;

/** The file parsed by `acceptAttachment`, if any, with a name safe to store and display. */
function attachedFile(req: Request): IncomingFile | undefined {
  if (!req.file) return undefined;
  // Keep only the base name (some browsers send a path) and cap its length.
  const name = req.file.originalname.split(/[\\/]/).pop()?.trim().slice(0, MAX_FILENAME_LENGTH);
  return {
    name: name || "fichier",
    mimeType: req.file.mimetype || "application/octet-stream",
    size: req.file.size,
    content: req.file.buffer,
  };
}

export const sendMessageHandler = async (req: Request, res: Response) => {
  const validation = sendMessageDto.safeParse(req.body ?? {});
  if (!validation.success) {
    res.status(400).json({ error: validation.error.flatten().fieldErrors });
    return;
  }

  const file = attachedFile(req);
  if (!validation.data.text && !file) {
    res.status(400).json({ error: "Le message ne peut pas être vide" });
    return;
  }

  // `requireAuth` guarantees these are set; guard defensively in case it is mounted without it.
  const { identityId, identityToken } = req;
  if (!identityId || !identityToken) {
    res.status(401).json({ error: "Token manquant" });
    return;
  }

  try {
    // Rainbow delivery continues in the background (see `SendMessageUseCase`).
    const { message } = await sendMessageUseCase.execute({
      communityId: String(req.params.id),
      subGroupId: String(req.params.subGroupId),
      authorId: identityId,
      authorToken: identityToken,
      text: validation.data.text,
      file,
    });
    res.status(201).json(toMessageResponse(message));
  } catch (error) {
    if (error instanceof CommunityNotFoundError || error instanceof SubGroupNotFoundError) {
      res.status(404).json({ error: error.message });
      return;
    }
    if (error instanceof NotCommunityMemberError || error instanceof NotSubGroupMemberError) {
      res.status(403).json({ error: error.message });
      return;
    }
    if (error instanceof FileStorageFailedError) {
      console.error("[send-message] fichier refusé par Rainbow :", error);
      res.status(502).json({ error: "Le fichier n'a pas pu être envoyé, réessayez plus tard" });
      return;
    }
    console.error("[send-message] erreur inattendue :", error);
    res.status(500).json({ error: "Une erreur inattendue s'est produite" });
  }
};
