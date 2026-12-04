import type { MessageProps } from "../../domain/message.types";
import type { CommunityRepositoryPort } from "../../database/community.repository.port";
import type { MessageRepositoryPort } from "../../database/message.repository.port";
import { loadCommunityForMember } from "../../services/community-access";

interface ListKnowledgeInput {
  communityId: string;
  userId: string;
}

export interface KnowledgeEntry extends MessageProps {
  subGroupName: string;
}

export class ListKnowledgeUseCase {
  constructor(
    private readonly communityRepository: CommunityRepositoryPort,
    private readonly messageRepository: MessageRepositoryPort,
  ) {}

  /** The community's knowledge base: its pinned messages, with their channel. Members only. */
  async execute(input: ListKnowledgeInput): Promise<KnowledgeEntry[]> {
    const { community } = await loadCommunityForMember(
      this.communityRepository,
      input.communityId,
      input.userId,
    );
    const messages = await this.messageRepository.listPinned(community.id);
    return messages.flatMap((message) => {
      const subGroup = community.findSubGroup(message.subGroupId);
      return subGroup ? [{ ...message, subGroupName: subGroup.name }] : [];
    });
  }
}
