import type { TagSource } from "./message.types";

/** A question/answer pair of a community's FAQ. */
export interface FaqEntryProps {
  id: string;
  communityId: string;
  question: string;
  answer: string;
  /** Who wrote it: a moderator, or a model. A moderator's edit makes it `USER`. */
  source: TagSource;
  createdAt: Date;
  updatedAt: Date;
}

export interface FaqContent {
  question: string;
  answer: string;
}

export const MAX_QUESTION_LENGTH = 300;
export const MAX_ANSWER_LENGTH = 5000;
