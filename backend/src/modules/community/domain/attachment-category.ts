export const ATTACHMENT_CATEGORIES = ["image", "pdf", "document", "spreadsheet", "other"] as const;
export type AttachmentCategory = (typeof ATTACHMENT_CATEGORIES)[number];

const DOCUMENT_TYPES = new Set([
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.oasis.opendocument.text",
  "application/rtf",
  "text/plain",
]);
const SPREADSHEET_TYPES = new Set([
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.oasis.opendocument.spreadsheet",
  "text/csv",
]);

/** Buckets a MIME type (case and parameters ignored) into a coarse category for file filtering. */
export function attachmentCategory(mimeType: string): AttachmentCategory {
  const type = (mimeType.split(";")[0] ?? "").trim().toLowerCase();
  if (type.startsWith("image/")) return "image";
  if (type === "application/pdf") return "pdf";
  if (DOCUMENT_TYPES.has(type)) return "document";
  if (SPREADSHEET_TYPES.has(type)) return "spreadsheet";
  return "other";
}
