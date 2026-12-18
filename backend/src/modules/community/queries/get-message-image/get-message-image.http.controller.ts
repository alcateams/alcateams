import { type Request, type Response } from "express";
import { RainbowIdentityProvider } from "../../../auth/rainbow-identity-provider.adapter";
import { CommunityRepository } from "../../database/community.repository";
import { MessageRepository } from "../../database/message.repository";
import {
  CommunityNotFoundError,
  MessageNotFoundError,
  NotCommunityMemberError,
  NotSubGroupMemberError,
  SubGroupNotFoundError,
} from "../../domain/community.errors";
import { FileDownloadFailedError } from "../../provider/file-storage.errors";
import { RainbowFileStorage } from "../../provider/rainbow-file-storage.adapter";
import { GetMessageImageUseCase } from "./get-message-image.use-case";

const getMessageImageUseCase = new GetMessageImageUseCase(
  new CommunityRepository(),
  new MessageRepository(),
  new RainbowFileStorage(),
  new RainbowIdentityProvider(),
);

export const getMessageImageHandler = async (req: Request, res: Response) => {
  // `requireAuth` guarantees `identityId` is set; guard defensively in case it is mounted without it.
  const identityId = req.identityId;
  if (!identityId) {
    res.status(401).json({ error: "Token manquant" });
    return;
  }

  try {
    const image = await getMessageImageUseCase.execute({
      communityId: String(req.params.id),
      subGroupId: String(req.params.subGroupId),
      messageId: String(req.params.messageId),
      userId: identityId,
    });
    // The type comes from our own detection at upload, never from Rainbow; `nosniff` stops the
    // browser from guessing another one. A shared image never changes, so it can be cached.
    res
      .status(200)
      .set({
        "Content-Type": image.mimeType,
        "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(image.fileName)}`,
        "Cache-Control": "private, max-age=86400, immutable",
        "X-Content-Type-Options": "nosniff",
      })
      .send(Buffer.from(image.data));
  } catch (error) {
    if (
      error instanceof CommunityNotFoundError ||
      error instanceof SubGroupNotFoundError ||
      error instanceof MessageNotFoundError
    ) {
      res.status(404).json({ error: error.message });
      return;
    }
    if (error instanceof NotCommunityMemberError || error instanceof NotSubGroupMemberError) {
      res.status(403).json({ error: error.message });
      return;
    }
    if (error instanceof FileDownloadFailedError) {
      console.error("[get-message-image] lecture de l'image depuis Rainbow impossible :", error);
      res.status(502).json({ error: "Image indisponible pour le moment" });
      return;
    }
    console.error("[get-message-image] erreur inattendue :", error);
    res.status(500).json({ error: "Une erreur inattendue s'est produite" });
  }
};
