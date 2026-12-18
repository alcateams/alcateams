/** Whether a message has been mirrored to the sub-group's Rainbow bubble yet. */
export type RainbowSyncStatus = "PENDING" | "SYNCED" | "FAILED";

/** Who set a tag: a member, or a model tagging messages automatically. */
export type TagSource = "USER" | "AI";

export interface MessageTag {
  name: string;
  source: TagSource;
}

/** An image shared in a message: its bytes live in Rainbow's file storage. */
export interface MessageImage {
  rainbowFileId: string;
  fileName: string;
  mimeType: string;
  /** In bytes. */
  size: number;
}

export interface MessageProps {
  id: string;
  subGroupId: string;
  authorId: string;
  authorPseudo: string;
  text: string;
  rainbowSyncStatus: RainbowSyncStatus;
  createdAt: Date;
  /** Pinned messages make up the community's knowledge base. */
  pinnedAt: Date | null;
  /** Sorted by name. */
  tags: MessageTag[];
  /** The shared image, if any (US-054). */
  image: MessageImage | null;
}

export const MAX_TAGS = 5;
export const MAX_TAG_LENGTH = 30;

/**
 * Normalizes tags whatever sets them (a member or a model): trimmed, lowercased, without a
 * leading `#`, deduplicated and sorted, so "Ouverture" and "#ouverture" are one tag.
 */
export function normalizeTags(tags: string[]): string[] {
  const names = tags.map((tag) => tag.trim().replace(/^#+/, "").trim().toLowerCase());
  return [...new Set(names.filter(Boolean))].sort();
}

/** Normalizes the tags and enforces the limits, whatever sets them. Throws a `RangeError`. */
export function validateTags(tags: string[]): string[] {
  const names = normalizeTags(tags);
  if (names.length > MAX_TAGS || names.some((tag) => tag.length > MAX_TAG_LENGTH)) {
    throw new RangeError(`${MAX_TAGS} tags de ${MAX_TAG_LENGTH} caractères au maximum`);
  }
  return names;
}

export interface CreateMessageProps {
  subGroupId: string;
  authorId: string;
  text: string;
  image?: MessageImage;
}
