import type { AttachmentCategory } from "../domain/attachment-category";
import type { MessageSearchSort, SnippetPart } from "./message-search.port";

export interface FileSearchQuery {
  /** Empty = every file. */
  query: string;
  /** Never empty. */
  subGroupIds: string[];
  category?: AttachmentCategory;
  sort: MessageSearchSort;
  limit: number;
  offset: number;
}

export interface FileSearchHit {
  id: string;
  communityId: string;
  subGroupId: string;
  authorId: string;
  authorPseudo: string;
  createdAt: Date;
  attachment: { name: SnippetPart[]; mimeType: string; size: number; category: AttachmentCategory };
}

export interface FileSearchResult {
  hits: FileSearchHit[];
  total: number;
}

export interface FileSearchPort {
  search(query: FileSearchQuery): Promise<FileSearchResult>;
}
