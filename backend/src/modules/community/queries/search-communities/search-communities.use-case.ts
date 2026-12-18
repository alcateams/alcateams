import type { Community } from "../../domain/community.entity";
import type { CommunityActivityStats } from "../../domain/community.types";
import type { CommunityRepositoryPort } from "../../database/community.repository.port";
import type { JoinRequestRepositoryPort } from "../../database/join-request.repository.port";
import type { MessageRepositoryPort } from "../../database/message.repository.port";
import { EMPTY_ACTIVITY_STATS, loadActivityStats } from "../../services/community-activity-stats";

/** Communities per page; the client stops asking once a page comes back empty. */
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

    const communityIds = communities.map((community) => community.id);
    // Only a private community can be asked to join.
    const privateIds = communities.filter((c) => c.isPrivate).map((c) => c.id);
    const [stats, pendingRequests] = await Promise.all([
      loadActivityStats(this.communityRepository, this.messageRepository, communityIds),
      this.joinRequestRepository.findPendingCommunityIds(userId, privateIds),
    ]);

    return communities.map((community) => ({
      community,
      stats: stats.get(community.id) ?? EMPTY_ACTIVITY_STATS,
      hasPendingJoinRequest: pendingRequests.has(community.id),
    }));
  }
}
