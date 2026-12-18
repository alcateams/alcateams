/** Image formats shown inline in the thread (US-054); any other file is downloaded (US-053). */
export const DISPLAYABLE_IMAGE_TYPES = ["image/jpeg", "image/png", "image/gif", "image/webp"];

export function isDisplayableImage(mimeType: string): boolean {
  return DISPLAYABLE_IMAGE_TYPES.includes(mimeType);
}

const startsWith = (data: Uint8Array, bytes: number[], offset = 0) =>
  bytes.every((byte, index) => data[offset + index] === byte);
const ascii = (text: string) => [...text].map((char) => char.charCodeAt(0));

/**
 * Recognizes a displayable image from its first bytes ("magic numbers"), never from the name or
 * the declared type, which the client controls. SVG is left out on purpose: it can carry scripts.
 */
export function detectImageType(data: Uint8Array): string | null {
  if (startsWith(data, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (startsWith(data, [0x89, ...ascii("PNG"), 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (startsWith(data, ascii("GIF87a")) || startsWith(data, ascii("GIF89a"))) return "image/gif";
  if (startsWith(data, ascii("RIFF")) && startsWith(data, ascii("WEBP"), 8)) return "image/webp";
  return null;
}

/**
 * The type an attached file is stored and served with. A real image gets its detected type, so
 * it can be shown inline; anything else keeps the type the client declared, except a claimed
 * image type, which the content didn't back: such a file is only ever downloaded.
 */
export function attachmentMimeType(declared: string, content: Uint8Array): string {
  const detected = detectImageType(content);
  if (detected) return detected;
  return isDisplayableImage(declared) ? "application/octet-stream" : declared;
}
