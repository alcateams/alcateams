import type { CommunityRepositoryPort } from "../../database/community.repository.port";
import {
  CannotExcludeModeratorError,
  CannotExcludeSelfError,
  CommunityNotFoundError,
  MemberNotFoundError,
  NotCommunityModeratorError,
} from "../../domain/community.errors";
import { MODERATION_ROLES } from "../../domain/community.types";
import type { BubbleMembershipSync } from "../../services/bubble-membership";

interface ExcludeMemberInput {
  communityId: string;
  callerId: string;
  targetUserId: string;
}

export class ExcludeMemberUseCase {
  constructor(
    private readonly communityRepository: CommunityRepositoryPort,
    private readonly bubbleMembership: Pick<BubbleMembershipSync, "removeMembers">,
  ) {}

  /**
   * Excludes a member from the community. Enforces, server-side:
   * - the caller is a moderator (`MODERATOR` or `COMODERATOR`) → 403 otherwise;
   * - the caller cannot exclude themselves → 403;
   * - the target must belong to the community → 404;
   * - a `MODERATOR` cannot be excluded (protects the creator and other moderators) → 403.
   *
   * Removal + the `EXCLUDED` notification are atomic; the member is then removed from the
   * sub-groups' Rainbow bubbles so they lose access there too.
   */
  async execute(input: ExcludeMemberInput): Promise<void> {
    const community = await this.communityRepository.findById(input.communityId);
    if (!community) throw new CommunityNotFoundError();

    const callerRole = await this.communityRepository.findMemberRole(
      input.communityId,
      input.callerId,
    );
    if (!callerRole || !MODERATION_ROLES.includes(callerRole)) {
      throw new NotCommunityModeratorError();
    }

    if (input.targetUserId === input.callerId) throw new CannotExcludeSelfError();

    const targetRole = await this.communityRepository.findMemberRole(
      input.communityId,
      input.targetUserId,
    );
    if (!targetRole) throw new MemberNotFoundError();
    if (targetRole === "MODERATOR") throw new CannotExcludeModeratorError();

    await this.communityRepository.excludeMemberAndNotify(input.communityId, input.targetUserId);
    await this.bubbleMembership.removeMembers(
      community.subGroups.map((subGroup) => subGroup.rainbowBubbleId),
      [input.targetUserId],
    );
  }
}
