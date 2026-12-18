import type { SnippetPart } from "./message-search.port";

export interface FaqSearchHit {
  id: string;
  communityId: string;
  question: SnippetPart[];
  /** Excerpt of the answer around the matches. */
  answer: SnippetPart[];
}

export interface FaqSearchQuery {
  query: string;
  /** Only entries from these communities are returned. */
  communityIds: string[];
  limit: number;
}

/** Full-text search over indexed FAQ entries. */
export interface FaqSearchPort {
  search(query: FaqSearchQuery): Promise<FaqSearchHit[]>;
}
