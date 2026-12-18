import express, { type NextFunction, type Request, type Response } from "express";
import { toMessageResponse } from "../../community.response";
import {
  CommunityNotFoundError,
  ImageTooLargeError,
  NotCommunityMemberError,
  NotSubGroupMemberError,
  SubGroupNotFoundError,
  UnsupportedImageError,
} from "../../domain/community.errors";
import { MAX_IMAGE_SIZE } from "../../domain/image";
import { FileUploadFailedError } from "../../provider/file-storage.errors";
import { sendMessageUseCase } from "../send-message/send-message.http.controller";

/** Header carrying the image's original name, URI-encoded (headers are ASCII only). */
const FILE_NAME_HEADER = "x-file-name";

/**
 * Reads the request body as the raw image bytes, whatever its declared type: the use case
 * recognizes the format from the bytes themselves. Slightly above the limit, so the use case
 * rejects an oversized image with its own message.
 */
export const readImageBody = express.raw({ type: () => true, limit: MAX_IMAGE_SIZE + 1 });

/** Turns the body parser's "too large" error into the API's JSON error shape. */
export const handleImageBodyError = (
  error: unknown,
  _req: Request,
  res: Response,
  next: NextFunction,
) => {
  if ((error as { type?: string } | null)?.type === "entity.too.large") {
    res.status(413).json({ error: new ImageTooLargeError(MAX_IMAGE_SIZE / (1024 * 1024)).message });
    return;
  }
  next(error);
};

function readFileName(req: Request): string | undefined {
  const header = req.header(FILE_NAME_HEADER);
  if (!header) return undefined;
  try {
    return decodeURIComponent(header);
  } catch {
    return undefined; // Malformed encoding: fall back to a generic name.
  }
}

export const sendImageHandler = async (req: Request, res: Response) => {
  // `requireAuth` guarantees these are set; guard defensively in case it is mounted without it.
  const { identityId, identityToken } = req;
  if (!identityId || !identityToken) {
    res.status(401).json({ error: "Token manquant" });
    return;
  }

  const data: unknown = req.body;
  if (!Buffer.isBuffer(data) || data.length === 0) {
    res.status(400).json({ error: "Aucune image reçue" });
    return;
  }

  try {
    // The image is stored in Rainbow before the message is saved; the bubble message itself is
    // sent in the background (see `SendMessageUseCase`).
    const { message } = await sendMessageUseCase.execute({
      communityId: String(req.params.id),
      subGroupId: String(req.params.subGroupId),
      authorId: identityId,
      authorToken: identityToken,
      text: "",
      image: { clientName: readFileName(req), data },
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
    if (error instanceof ImageTooLargeError) {
      res.status(413).json({ error: error.message });
      return;
    }
    if (error instanceof UnsupportedImageError) {
      res.status(415).json({ error: error.message });
      return;
    }
    if (error instanceof FileUploadFailedError) {
      console.error("[send-image] envoi de l'image à Rainbow impossible :", error);
      res.status(502).json({ error: "Rainbow n'a pas accepté l'image. Réessayez plus tard." });
      return;
    }
    console.error("[send-image] erreur inattendue :", error);
    res.status(500).json({ error: "Une erreur inattendue s'est produite" });
  }
};
