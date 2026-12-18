import { type Request, type Response } from "express";
import { RainbowIdentityProvider } from "../../../auth/rainbow-identity-provider.adapter";
import { CommunityRepository } from "../../database/community.repository";
import { MessageRepository } from "../../database/message.repository";
import {
  AttachmentNotFoundError,
  CommunityNotFoundError,
  NotCommunityMemberError,
  NotSubGroupMemberError,
  SubGroupNotFoundError,
} from "../../domain/community.errors";
import { isDisplayableImage } from "../../domain/image";
import { FileStorageFailedError } from "../../provider/file-storage.errors";
import { RainbowFileStorageProvider } from "../../provider/rainbow-file-storage.adapter";
import { DownloadAttachmentUseCase } from "./download-attachment.use-case";

const downloadAttachmentUseCase = new DownloadAttachmentUseCase(
  new CommunityRepository(),
  new MessageRepository(),
  new RainbowFileStorageProvider(),
  new RainbowIdentityProvider(),
);

/**
 * `attachment` makes the browser save the file instead of rendering it: a shared HTML or SVG
 * file must never run in the app's origin. Images are the exception (US-054), shown `inline` in
 * the thread: their type was checked against their content when they were sent, and `nosniff`
 * stops the browser from reading them as anything else. The ASCII `filename` is the fallback for
 * old clients, `filename*` carries the real (UTF-8) name.
 */
function contentDisposition(name: string, mimeType: string): string {
  const disposition = isDisplayableImage(mimeType) ? "inline" : "attachment";
  const ascii = name.replace(/[^\x20-\x7e]|["\\]/g, "_");
  return `${disposition}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`;
}

export const downloadAttachmentHandler = async (req: Request, res: Response) => {
  // `requireAuth` guarantees `identityId` is set; guard defensively in case it is mounted without it.
  const identityId = req.identityId;
  if (!identityId) {
    res.status(401).json({ error: "Token manquant" });
    return;
  }

  try {
    const file = await downloadAttachmentUseCase.execute({
      communityId: String(req.params.id),
      subGroupId: String(req.params.subGroupId),
      messageId: String(req.params.messageId),
      userId: identityId,
    });
    res.setHeader("Content-Type", file.mimeType);
    res.setHeader("Content-Disposition", contentDisposition(file.name, file.mimeType));
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.status(200).send(file.content);
  } catch (error) {
    if (
      error instanceof CommunityNotFoundError ||
      error instanceof SubGroupNotFoundError ||
      error instanceof AttachmentNotFoundError
    ) {
      res.status(404).json({ error: error.message });
      return;
    }
    if (error instanceof NotCommunityMemberError || error instanceof NotSubGroupMemberError) {
      res.status(403).json({ error: error.message });
      return;
    }
    if (error instanceof FileStorageFailedError) {
      console.error("[download-attachment] lecture du fichier chez Rainbow impossible :", error);
      res.status(502).json({ error: "Le fichier n'a pas pu être récupéré, réessayez plus tard" });
      return;
    }
    console.error("[download-attachment] erreur inattendue :", error);
    res.status(500).json({ error: "Une erreur inattendue s'est produite" });
  }
};
