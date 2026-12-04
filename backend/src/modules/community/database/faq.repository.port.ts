import type { FaqContent, FaqEntryProps } from "../domain/faq.types";
import type { TagSource } from "../domain/message.types";

export interface FaqRepositoryPort {
  /** Oldest first, so the FAQ keeps the order it was written in. */
  list(communityId: string): Promise<FaqEntryProps[]>;
  create(communityId: string, content: FaqContent, source: TagSource): Promise<FaqEntryProps>;
  /** Returns `null` when the community has no such entry. */
  update(
    communityId: string,
    entryId: string,
    content: FaqContent,
    source: TagSource,
  ): Promise<FaqEntryProps | null>;
  /** Returns `false` when the community has no such entry. */
  delete(communityId: string, entryId: string): Promise<boolean>;
}
