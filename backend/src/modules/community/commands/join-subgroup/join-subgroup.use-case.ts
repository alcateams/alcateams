import type { CommunityRepositoryPort } from "../../database/community.repository.port";
import { SubGroupNotFoundError } from "../../domain/community.errors";
import type { SubGroupProps } from "../../domain/community.types";
import type { BubbleMembershipSync } from "../../services/bubble-membership";
import { loadCommunityForMember } from "../../services/community-access";

interface JoinSubGroupInput {
  communityId: string;
  subGroupId: string;
  userId: string;
}

export class JoinSubGroupUseCase {
  constructor(
    private readonly communityRepository: CommunityRepositoryPort,
    private readonly bubbleMembership: Pick<BubbleMembershipSync, "addMembers">,
  ) {}

  /**
   * Lets a community member join one of its sub-groups. The DB membership is written first
   * (`AlreadySubGroupMemberError` if it exists), then the Rainbow bubble is joined best effort.
   */
  async execute(input: JoinSubGroupInput): Promise<SubGroupProps> {
    const { community } = await loadCommunityForMember(
      this.communityRepository,
      input.communityId,
      input.userId,
    );
    const subGroup = community.findSubGroup(input.subGroupId);
    if (!subGroup) throw new SubGroupNotFoundError();

    await this.communityRepository.addSubGroupMember(subGroup.id, input.userId);
    await this.bubbleMembership.addMembers([subGroup.rainbowBubbleId], [input.userId]);
    return subGroup;
  }
}
