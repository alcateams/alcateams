import type { Community } from "../../domain/community.entity";
import { CommunityNotFoundError, PrivateCommunityError } from "../../domain/community.errors";
import type { CommunityRepositoryPort } from "../../database/community.repository.port";
import type { BubbleMembershipSync } from "../../services/bubble-membership";

interface JoinCommunityInput {
  communityId: string;
  userId: string;
}

export class JoinCommunityUseCase {
  constructor(
    private readonly communityRepository: CommunityRepositoryPort,
    private readonly bubbleMembership: Pick<BubbleMembershipSync, "addMembers">,
  ) {}

  /**
   * Adds the already-authenticated user as a member of the community. `addMember` also creates
   * their General channel membership in the DB (same transaction); the other sub-groups are
   * joined separately. Only the General Rainbow bubble is joined here (none if the community has
   * no General channel yet). Returns the community so the caller can expose its sub-groups.
   * `addMember` rejects with `AlreadyMemberError` if the membership already exists.
   */
  async execute(input: JoinCommunityInput): Promise<Community> {
    const community = await this.communityRepository.findById(input.communityId);
    if (!community) throw new CommunityNotFoundError();
    if (community.isPrivate) throw new PrivateCommunityError();

    await this.communityRepository.addMember(input.communityId, input.userId);
    const generalBubbleId = community.generalChannel?.rainbowBubbleId;
    if (generalBubbleId) await this.bubbleMembership.addMembers([generalBubbleId], [input.userId]);
    return community;
  }
}
