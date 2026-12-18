import type { ActivityGranularity } from "../domain/community-activity";
import type {
  CreateMessageProps,
  MessageProps,
  RainbowSyncStatus,
  TagSource,
} from "../domain/message.types";

/** Which messages `countByPeriod` counts, and how it groups them. */
export interface MessageCountQuery {
  granularity: ActivityGranularity;
  /** First calendar day counted (`YYYY-MM-DD`), from its midnight in `timeZone`. */
  from: string;
  /** IANA time zone whose calendar decides each message's day and month. */
  timeZone: string;
  /** Counts only this user's messages; every author's when omitted. */
  authorId?: string;
}

export interface MessagePage {
  /** Newest first. */
  messages: MessageProps[];
  /** Id to pass as `before` to fetch the next (older) page, or `null` on the last page. */
  nextCursor: string | null;
}

/** Message activity of one community, across all its sub-groups. */
export interface CommunityMessageActivity {
  /** Messages posted since the requested date. */
  messageCount: number;
  /** Distinct authors since the requested date who are still members of the community. */
  activeMemberCount: number;
  /** Most recent message, whatever its age. */
  lastMessageAt: Date | null;
}

export interface MessageRepositoryPort {
  save(message: CreateMessageProps): Promise<MessageProps>;
  /** Pages through a sub-group's messages, newest first, starting before the `before` message. */
  listBySubGroup(
    subGroupId: string,
    page: { before?: string; limit: number },
  ): Promise<MessagePage>;
  updateRainbowSync(
    messageId: string,
    status: RainbowSyncStatus,
    rainbowMessageId?: string,
  ): Promise<void>;
  /**
   * Message activity of each given community since `since`. A community that has never had a
   * message is absent from the map.
   */
  getActivity(communityIds: string[], since: Date): Promise<Map<string, CommunityMessageActivity>>;
  /**
   * Message count of the community, across all its sub-groups, per day (`YYYY-MM-DD`) or month
   * (`YYYY-MM`) of `query.timeZone`, from `query.from` on. A day or month without messages is
   * absent from the map.
   */
  countByPeriod(communityId: string, query: MessageCountQuery): Promise<Map<string, number>>;
  findById(messageId: string): Promise<MessageProps | null>;
  /**
   * Pins or unpins a message; pinning an already pinned message keeps its original date. Given
   * `tags`, also replaces the members' tags (as `replaceTags(..., "USER")`), atomically.
   */
  setPinned(messageId: string, pinned: boolean, tags?: string[]): Promise<void>;
  /**
   * Replaces the message's tags set by `source` with `tags`, normalized and capped (`validateTags`
   * throws a `RangeError` past the limits). A member's
   * list is authoritative: it also drops or takes over the model's tags. A model's list never
   * touches the tags a member set.
   */
  replaceTags(messageId: string, tags: string[], source: TagSource): Promise<void>;
  /** The community's pinned messages, most recently pinned first. */
  listPinned(communityId: string): Promise<MessageProps[]>;
}
