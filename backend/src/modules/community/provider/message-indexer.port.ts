import type { MessageProps } from "../domain/message.types";

/** Attachments aren't searched (only their message's text is), so the indexer doesn't need them. */
export interface IndexedMessage extends Omit<MessageProps, "attachment"> {
  communityId: string;
}

/** Feeds posted messages to the full-text search engine (US-081). */
export interface MessageIndexerPort {
  /** Adds the messages to the index, replacing any already indexed under the same id. */
  index(messages: IndexedMessage[]): Promise<void>;
}
