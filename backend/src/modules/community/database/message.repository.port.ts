import type { CreateMessageProps, MessageProps, RainbowSyncStatus } from "../domain/message.types";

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
}
