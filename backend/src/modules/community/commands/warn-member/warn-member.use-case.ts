import type { CommunityRepositoryPort } from "../../database/community.repository.port";
import {
  CannotWarnSelfError,
  CommunityNotFoundError,
  MemberNotFoundError,
  NotCommunityModeratorError,
} from "../../domain/community.errors";
import { MODERATION_ROLES } from "../../domain/community.types";

interface WarnMemberInput {
  communityId: string;
  callerId: string;
  targetUserId: string;
}

export class WarnMemberUseCase {
  constructor(private readonly communityRepository: CommunityRepositoryPort) {}

  /**
   * Issues a warning to a member. Enforces, server-side:
   * - the caller is a moderator of this community (`MODERATOR` or `COMODERATOR`) → 403 otherwise;
   * - the caller cannot warn themselves → 403;
   * - the target must belong to the community → 404.
   *
   * The warning and its notification are written atomically by `warnMember`.
   * Returns the member's total warning count after the new warning.
   */
  async execute(input: WarnMemberInput): Promise<{ userId: string; warningCount: number }> {
    const community = await this.communityRepository.findById(input.communityId);
    if (!community) throw new CommunityNotFoundError();

    const callerRole = await this.communityRepository.findMemberRole(
      input.communityId,
      input.callerId,
    );
    if (!callerRole || !MODERATION_ROLES.includes(callerRole)) {
      throw new NotCommunityModeratorError();
    }

    if (input.targetUserId === input.callerId) throw new CannotWarnSelfError();

    const targetRole = await this.communityRepository.findMemberRole(
      input.communityId,
      input.targetUserId,
    );
    if (!targetRole) throw new MemberNotFoundError();

    await this.communityRepository.warnMember(
      input.communityId,
      input.targetUserId,
      input.callerId,
    );

    const warningCount = await this.communityRepository.countWarnings(
      input.communityId,
      input.targetUserId,
    );
    return { userId: input.targetUserId, warningCount };
  }
}
