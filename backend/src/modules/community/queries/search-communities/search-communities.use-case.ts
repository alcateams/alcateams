import type { Community } from "../../domain/community.entity";
import type { CommunityActivityStats } from "../../domain/community.types";
import type { CommunityRepositoryPort } from "../../database/community.repository.port";
import type { JoinRequestRepositoryPort } from "../../database/join-request.repository.port";
import type { MessageRepositoryPort } from "../../database/message.repository.port";

/** Stats cover the last 30 days, except the last message date. */
const ACTIVITY_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

/** Communities per page; the client stops asking once a page comes back shorter. */
export const SEARCH_PAGE_SIZE = 20;

export interface CommunitySearchResult {
  community: Community;
  stats: CommunityActivityStats;
  /** Whether the searching user awaits a decision on their request to join this community. */
  hasPendingJoinRequest: boolean;
}

export class SearchCommunitiesUseCase {
  constructor(
    private readonly communityRepository: CommunityRepositoryPort,
    private readonly messageRepository: MessageRepositoryPort,
    private readonly joinRequestRepository: JoinRequestRepositoryPort,
  ) {}

  // Token validation happens upstream in the `requireAuth` middleware; this use case
  // returns the communities whose name or description matches the search term, each with its
  // recent activity so the user can compare them before joining.
  async execute(term: string, userId: string, page = 0): Promise<CommunitySearchResult[]> {
    // A blank term lists every community, so the directory is never empty.
    const communities = await this.communityRepository.search(
      term.trim(),
      userId,
      page * SEARCH_PAGE_SIZE,
      SEARCH_PAGE_SIZE,
    );
    if (communities.length === 0) return [];

    // One grouped query per repository for all results, rather than two per community.
    const communityIds = communities.map((community) => community.id);
    const since = new Date(Date.now() - ACTIVITY_WINDOW_MS);
    // Only a private community can be asked to join.
    const privateIds = communities.filter((c) => c.isPrivate).map((c) => c.id);
    const [memberCounts, activity, pendingRequests] = await Promise.all([
      this.communityRepository.countMembers(communityIds),
      this.messageRepository.getActivity(communityIds, since),
      this.joinRequestRepository.findPendingCommunityIds(userId, privateIds),
    ]);

    return communities.map((community) => {
      // A community that has never had a message is absent from `activity`.
      const messages = activity.get(community.id);
      return {
        community,
        stats: {
          memberCount: memberCounts.get(community.id) ?? 0,
          activeMemberCount: messages?.activeMemberCount ?? 0,
          messageCount: messages?.messageCount ?? 0,
          lastMessageAt: messages?.lastMessageAt ?? null,
        },
        hasPendingJoinRequest: pendingRequests.has(community.id),
      };
    });
  }
}
