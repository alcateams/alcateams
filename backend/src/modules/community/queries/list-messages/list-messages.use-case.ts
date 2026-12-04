import type { CommunityRepositoryPort } from "../../database/community.repository.port";
import type { MessagePage, MessageRepositoryPort } from "../../database/message.repository.port";
import { loadSubGroupForMember } from "../../services/community-access";

interface ListMessagesInput {
  communityId: string;
  subGroupId: string;
  userId: string;
  before?: string;
  limit: number;
}

export class ListMessagesUseCase {
  constructor(
    private readonly communityRepository: CommunityRepositoryPort,
    private readonly messageRepository: MessageRepositoryPort,
  ) {}

  /** Returns a page of a channel's history, newest first. Sub-group members only. */
  async execute(input: ListMessagesInput): Promise<MessagePage> {
    await loadSubGroupForMember(
      this.communityRepository,
      input.communityId,
      input.subGroupId,
      input.userId,
    );

    return this.messageRepository.listBySubGroup(input.subGroupId, {
      before: input.before,
      limit: input.limit,
    });
  }
}
