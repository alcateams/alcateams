import type { JoinRequestDecision, JoinRequestDetails } from "../domain/join-request.types";

export interface JoinRequestRepositoryPort {
  /**
   * Opens a request for the user to join the community (or re-opens one that was already
   * decided) and notifies every moderator and co-moderator, atomically.
   * Throws `JoinRequestAlreadyPendingError` if a request is already pending.
   */
  createAndNotifyModerators(communityId: string, userId: string): Promise<void>;
  /** Lists the community's pending requests, oldest first. */
  listPending(communityId: string): Promise<JoinRequestDetails[]>;
  /** Returns which of the given communities the user has a pending request for. */
  findPendingCommunityIds(userId: string, communityIds: string[]): Promise<Set<string>>;
  /** Pending request count of each given community; a community without any is absent. */
  countPending(communityIds: string[]): Promise<Map<string, number>>;
  /**
   * Records the decision on the user's pending request and notifies them, atomically. Accepting
   * also adds them as a member. Throws `JoinRequestNotFoundError` if no request is pending.
   */
  decideAndNotify(
    communityId: string,
    userId: string,
    decision: JoinRequestDecision,
  ): Promise<void>;
}
