import type { CommunityRepositoryPort } from "../../database/community.repository.port";
import {
  CommunityNotFoundError,
  MemberNotFoundError,
  NotCommunityMemberError,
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
   * Returns a member's profile (join date, activity). Open to every member of the community, so
   * any of them can click an author in a discussion; the email and the warning count are only
   * filled in for a moderator (`MODERATOR` or `COMODERATOR`), `null` for everyone else.
   */
  async execute(input: GetMemberInput): Promise<CommunityMemberProfile> {
    const community = await this.communityRepository.findById(input.communityId);
    if (!community) throw new CommunityNotFoundError();

    const callerRole = await this.communityRepository.findMemberRole(
      input.communityId,
      input.callerId,
    );
    if (!callerRole) throw new NotCommunityMemberError();
    const isModeratorView = MODERATION_ROLES.includes(callerRole);

    const member = await this.communityRepository.findMemberDetails(
      input.communityId,
      input.targetUserId,
    );
    if (!member) throw new MemberNotFoundError();

    const [activity, warningCount] = await Promise.all([
      this.communityRepository.getMemberActivity(input.communityId, input.targetUserId),
      isModeratorView
        ? this.communityRepository.countWarnings(input.communityId, input.targetUserId)
        : Promise.resolve(null),
    ]);

    return {
      ...member,
      email: isModeratorView ? member.email : null,
      messageCount: activity.messageCount,
      lastMessageAt: activity.lastMessageAt,
      warningCount,
    };
  }
}
