import type { CommunityRepositoryPort } from "../../database/community.repository.port";
import type { JoinRequestRepositoryPort } from "../../database/join-request.repository.port";
import {
  AlreadyMemberError,
  CommunityNotFoundError,
  PublicCommunityError,
} from "../../domain/community.errors";

interface RequestToJoinInput {
  communityId: string;
  userId: string;
}

export class RequestToJoinUseCase {
  constructor(
    private readonly communityRepository: CommunityRepositoryPort,
    private readonly joinRequestRepository: JoinRequestRepositoryPort,
  ) {}

  /**
   * Asks to join a private community: its moderators are notified and one of them decides.
   * A public community is joined directly instead (409), as is one the user already belongs to.
   * Asking again after a decision re-opens the request; asking while one is pending is a 409.
   */
  async execute(input: RequestToJoinInput): Promise<void> {
    const [community, role] = await Promise.all([
      this.communityRepository.findById(input.communityId),
      this.communityRepository.findMemberRole(input.communityId, input.userId),
    ]);
    if (!community) throw new CommunityNotFoundError();
    if (role) throw new AlreadyMemberError();
    if (!community.isPrivate) throw new PublicCommunityError();

    await this.joinRequestRepository.createAndNotifyModerators(input.communityId, input.userId);
  }
}
