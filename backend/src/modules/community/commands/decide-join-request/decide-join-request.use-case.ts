import type { CommunityRepositoryPort } from "../../database/community.repository.port";
import type { JoinRequestRepositoryPort } from "../../database/join-request.repository.port";
import type { JoinRequestDecision } from "../../domain/join-request.types";
import type { BubbleMembershipSync } from "../../services/bubble-membership";
import { loadCommunityForModerator } from "../../services/community-access";

interface DecideJoinRequestInput {
  communityId: string;
  callerId: string;
  requesterId: string;
  decision: JoinRequestDecision;
}

export class DecideJoinRequestUseCase {
  constructor(
    private readonly communityRepository: CommunityRepositoryPort,
    private readonly joinRequestRepository: JoinRequestRepositoryPort,
    private readonly bubbleMembership: Pick<BubbleMembershipSync, "addMembers">,
  ) {}

  /**
   * Accepts or rejects a pending request to join a private community; reserved to its moderators
   * (`MODERATOR` or `COMODERATOR`). The requester is notified of the decision. Once accepted,
   * they are a member and are added to the Rainbow bubbles of every channel, as when joining.
   */
  async execute(input: DecideJoinRequestInput): Promise<void> {
    const { community } = await loadCommunityForModerator(
      this.communityRepository,
      input.communityId,
      input.callerId,
    );

    await this.joinRequestRepository.decideAndNotify(
      input.communityId,
      input.requesterId,
      input.decision,
    );

    if (input.decision === "ACCEPTED") {
      await this.bubbleMembership.addMembers(
        community.subGroups.map((subGroup) => subGroup.rainbowBubbleId),
        [input.requesterId],
      );
    }
  }
}
