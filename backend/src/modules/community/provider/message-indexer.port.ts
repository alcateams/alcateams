import type { MessageProps } from "../domain/message.types";

/** A message as indexed for search; a shared image isn't searchable. */
export interface IndexedMessage extends Omit<MessageProps, "image"> {
  communityId: string;
}

/** Feeds posted messages to the full-text search engine (US-081). */
export interface MessageIndexerPort {
  /** Adds the messages to the index, replacing any already indexed under the same id. */
  index(messages: IndexedMessage[]): Promise<void>;
}
