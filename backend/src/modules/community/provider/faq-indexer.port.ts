export interface IndexedFaqEntry {
  id: string;
  communityId: string;
  question: string;
  answer: string;
  updatedAt: Date;
}

/** Feeds the community FAQs to the full-text search engine. */
export interface FaqIndexerPort {
  /** Adds the entries to the index, replacing any already indexed under the same id. */
  index(entries: IndexedFaqEntry[]): Promise<void>;
  remove(entryId: string): Promise<void>;
}
