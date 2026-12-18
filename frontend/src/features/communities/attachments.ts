/**
 * Mirrors the API's default `MAX_ATTACHMENT_SIZE_MB` (US-053). Checking it here only spares the
 * member a useless upload: the server enforces it and answers 413 beyond it.
 */
export const MAX_ATTACHMENT_SIZE_MB = 10
export const MAX_ATTACHMENT_BYTES = MAX_ATTACHMENT_SIZE_MB * 1024 * 1024

/**
 * Image types the API serves for display (US-054): an attached file only gets one of them once
 * the server has checked its content, so anything else stays a download card.
 */
export const DISPLAYABLE_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
]

export const isDisplayableImage = (mimeType: string) =>
  DISPLAYABLE_IMAGE_TYPES.includes(mimeType)

const sizeFormat = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 })

/** "512 o", "48 Ko", "3,4 Mo". */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`
  if (bytes < 1024 * 1024) return `${sizeFormat.format(bytes / 1024)} Ko`
  return `${sizeFormat.format(bytes / (1024 * 1024))} Mo`
}
