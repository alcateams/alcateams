import type { CommunityRepositoryPort } from "../../database/community.repository.port";
import {
  CommunityNotFoundError,
  MemberNotFoundError,
  NotCommunityModeratorError,
} from "../../domain/community.errors";
import type { CommunityMemberProfile } from "../../domain/community.types";
import { MODERATION_ROLES } from "../../domain/community.types";

interface GetMemberInput {
  communityId: string;
  callerId: string;
  targetUserId: string;
}

export class GetMemberUseCase {
  constructor(private readonly communityRepository: CommunityRepositoryPort) {}

  /**
   * Returns a member's profile (identity, join date, activity, warning count). Exposes personal
   * data, so it is reserved to the community's moderators (`MODERATOR` or `COMODERATOR`).
   */
  async execute(input: GetMemberInput): Promise<CommunityMemberProfile> {
    const community = await this.communityRepository.findById(input.communityId);
    if (!community) throw new CommunityNotFoundError();

    const callerRole = await this.communityRepository.findMemberRole(
      input.communityId,
      input.callerId,
    );
    if (!callerRole || !MODERATION_ROLES.includes(callerRole)) {
      throw new NotCommunityModeratorError();
    }

    const member = await this.communityRepository.findMemberDetails(
      input.communityId,
      input.targetUserId,
    );
    if (!member) throw new MemberNotFoundError();

    const [activity, warningCount] = await Promise.all([
      this.communityRepository.getMemberActivity(input.communityId, input.targetUserId),
      this.communityRepository.countWarnings(input.communityId, input.targetUserId),
    ]);

    return {
      ...member,
      messageCount: activity.messageCount,
      lastMessageAt: activity.lastMessageAt,
      warningCount,
    };
  }
}
