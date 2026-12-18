/** Image formats a member may share in a sub-group (US-054). */
export interface ImageType {
  mimeType: string;
  extension: string;
}

/** Largest image a member may share, in bytes. */
export const MAX_IMAGE_SIZE = 10 * 1024 * 1024;

const JPEG: ImageType = { mimeType: "image/jpeg", extension: "jpg" };
const PNG: ImageType = { mimeType: "image/png", extension: "png" };
const GIF: ImageType = { mimeType: "image/gif", extension: "gif" };
const WEBP: ImageType = { mimeType: "image/webp", extension: "webp" };

const startsWith = (data: Uint8Array, bytes: number[], offset = 0) =>
  bytes.every((byte, index) => data[offset + index] === byte);
const ascii = (text: string) => [...text].map((char) => char.charCodeAt(0));

/**
 * Recognizes a supported image from its first bytes ("magic numbers"), never from the name or
 * the declared type, which the client controls. SVG is left out on purpose: it can carry scripts.
 */
export function detectImageType(data: Uint8Array): ImageType | null {
  if (startsWith(data, [0xff, 0xd8, 0xff])) return JPEG;
  if (startsWith(data, [0x89, ...ascii("PNG"), 0x0d, 0x0a, 0x1a, 0x0a])) return PNG;
  if (startsWith(data, ascii("GIF87a")) || startsWith(data, ascii("GIF89a"))) return GIF;
  if (startsWith(data, ascii("RIFF")) && startsWith(data, ascii("WEBP"), 8)) return WEBP;
  return null;
}

const MAX_FILE_NAME_LENGTH = 100;

/**
 * A safe display name for the shared image: the client's base name without its extension,
 * stripped of control and path characters, capped, then given the extension of the detected
 * type. Falls back to `image` when nothing usable is left.
 */
export function imageFileName(clientName: string | undefined, type: ImageType): string {
  const baseName = (clientName ?? "").split(/[/\\]/).pop() ?? "";
  const stem = baseName
    .replace(/\.[^.]*$/, "")
    // oxlint-disable-next-line no-control-regex -- stripping control characters is the point.
    .replace(/[\u0000-\u001f\u007f<>:"|?*]/g, "")
    .trim()
    .slice(0, MAX_FILE_NAME_LENGTH);
  return `${stem || "image"}.${type.extension}`;
}
