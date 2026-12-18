import type { NextFunction, Request, Response } from "express";
import multer from "multer";
import { env } from "../../../../config/env.config";

export const MAX_ATTACHMENT_BYTES = env.MAX_ATTACHMENT_SIZE_MB * 1024 * 1024;

const parseFile = multer({
  // Files go straight to Rainbow: keeping them in memory (at most the size limit) avoids
  // temporary files on the server's disk.
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_ATTACHMENT_BYTES, files: 1 },
  // Without this, busboy decodes filenames as latin1 and "été.pdf" arrives garbled.
  defParamCharset: "utf8",
}).single("file");

/**
 * Parses the optional `file` field of a multipart message (US-053). JSON bodies pass through
 * untouched, so text-only messages keep working as before. Mount it after `requireAuth`, so
 * anonymous requests are rejected before any upload is buffered.
 */
export function acceptAttachment(req: Request, res: Response, next: NextFunction): void {
  parseFile(req, res, (error: unknown) => {
    if (error instanceof multer.MulterError) {
      if (error.code === "LIMIT_FILE_SIZE") {
        res.status(413).json({
          error: `Le fichier dépasse la taille maximale autorisée (${env.MAX_ATTACHMENT_SIZE_MB} Mo)`,
        });
        return;
      }
      res
        .status(400)
        .json({ error: "Envoi du fichier invalide : un seul fichier, champ « file »" });
      return;
    }
    if (error) {
      next(error);
      return;
    }
    next();
  });
}
