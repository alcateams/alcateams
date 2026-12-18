import type {
  CommunityRepositoryPort,
  CommunityWithRole,
} from "../../database/community.repository.port";
import type { JoinRequestRepositoryPort } from "../../database/join-request.repository.port";
import type { MessageRepositoryPort } from "../../database/message.repository.port";
import { MODERATION_ROLES, type CommunityActivityStats } from "../../domain/community.types";
import { EMPTY_ACTIVITY_STATS, loadActivityStats } from "../../services/community-activity-stats";

/** One of the user's communities, with their role, its recent activity and the requests awaiting their decision. */
export interface MyCommunity extends CommunityWithRole {
  /** Pending join requests; always 0 where the user isn't a moderator, as they can't decide. */
  pendingJoinRequestCount: number;
  /** Ids of this community's channels the user joined. */
  joinedSubGroupIds: string[];
  /** Shown on the community's card, so the user sees its activity without opening it. */
  stats: CommunityActivityStats;
}

export class ListMyCommunitiesUseCase {
  constructor(
    private readonly communityRepository: CommunityRepositoryPort,
    private readonly joinRequestRepository: JoinRequestRepositoryPort,
    private readonly messageRepository: MessageRepositoryPort,
  ) {}

  // Token validation happens upstream in the `requireAuth` middleware; this use case lists the
  // communities the already-authenticated user belongs to, each paired with the user's own role
  // so the UI can gate moderator-only actions (e.g. managing members).
  async execute(userId: string): Promise<MyCommunity[]> {
    const communities = await this.communityRepository.listForUserWithRole(userId);
    const moderatedIds = communities
      .filter((entry) => MODERATION_ROLES.includes(entry.myRole))
      .map((entry) => entry.community.id);
    const [pendingCounts, stats, joinedSubGroupIds] = await Promise.all([
      this.joinRequestRepository.countPending(moderatedIds),
      loadActivityStats(
        this.communityRepository,
        this.messageRepository,
        communities.map((entry) => entry.community.id),
      ),
      this.communityRepository.listJoinedSubGroupIdsForUser(userId),
    ]);
    const joined = new Set(joinedSubGroupIds);

    return communities.map((entry) => ({
      ...entry,
      pendingJoinRequestCount: pendingCounts.get(entry.community.id) ?? 0,
      joinedSubGroupIds: entry.community.subGroups
        .map((subGroup) => subGroup.id)
        .filter((id) => joined.has(id)),
      stats: stats.get(entry.community.id) ?? EMPTY_ACTIVITY_STATS,
    }));
  }
}
