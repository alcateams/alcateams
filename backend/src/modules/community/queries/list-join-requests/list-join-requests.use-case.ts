import type { CommunityRepositoryPort } from "../../database/community.repository.port";
import type { JoinRequestRepositoryPort } from "../../database/join-request.repository.port";
import type { JoinRequestDetails } from "../../domain/join-request.types";
import { loadCommunityForModerator } from "../../services/community-access";

interface ListJoinRequestsInput {
  communityId: string;
  callerId: string;
}

export class ListJoinRequestsUseCase {
  constructor(
    private readonly communityRepository: CommunityRepositoryPort,
    private readonly joinRequestRepository: JoinRequestRepositoryPort,
  ) {}

  /**
   * Lists the pending requests to join a community. Like the member list, it exposes personal
   * data (email), so it is reserved to the community's moderators (`MODERATOR`, `COMODERATOR`).
   */
  async execute(input: ListJoinRequestsInput): Promise<JoinRequestDetails[]> {
    await loadCommunityForModerator(this.communityRepository, input.communityId, input.callerId);
    return this.joinRequestRepository.listPending(input.communityId);
  }
}
