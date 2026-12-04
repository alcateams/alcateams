import type {
  CommunityRepositoryPort,
  CommunityWithRole,
} from "../../database/community.repository.port";
import type { JoinRequestRepositoryPort } from "../../database/join-request.repository.port";
import { MODERATION_ROLES } from "../../domain/community.types";

/** One of the user's communities, with their role and the requests awaiting their decision. */
export interface MyCommunity extends CommunityWithRole {
  /** Pending join requests; always 0 where the user isn't a moderator, as they can't decide. */
  pendingJoinRequestCount: number;
}

export class ListMyCommunitiesUseCase {
  constructor(
    private readonly communityRepository: CommunityRepositoryPort,
    private readonly joinRequestRepository: JoinRequestRepositoryPort,
  ) {}

  // Token validation happens upstream in the `requireAuth` middleware; this use case lists the
  // communities the already-authenticated user belongs to, each paired with the user's own role
  // so the UI can gate moderator-only actions (e.g. managing members).
  async execute(userId: string): Promise<MyCommunity[]> {
    const communities = await this.communityRepository.listForUserWithRole(userId);
    const moderatedIds = communities
      .filter((entry) => MODERATION_ROLES.includes(entry.myRole))
      .map((entry) => entry.community.id);
    const pendingCounts = await this.joinRequestRepository.countPending(moderatedIds);

    return communities.map((entry) => ({
      ...entry,
      pendingJoinRequestCount: pendingCounts.get(entry.community.id) ?? 0,
    }));
  }
}
