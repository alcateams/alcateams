import { MessageNotFoundError } from "../../domain/community.errors";
import type { MessageProps } from "../../domain/message.types";
import type { CommunityRepositoryPort } from "../../database/community.repository.port";
import type { MessageRepositoryPort } from "../../database/message.repository.port";
import type { MessageIndexerPort } from "../../provider/message-indexer.port";
import { loadCommunityForMember } from "../../services/community-access";

interface PinMessageInput {
  communityId: string;
  messageId: string;
  userId: string;
  pinned: boolean;
  /** Normalized; replaces the tags members set when given. */
  tags?: string[];
}

export interface PinnedMessage {
  message: MessageProps;
  /** Settles once the message is re-indexed. Never rejects. */
  indexing: Promise<void>;
}

export class PinMessageUseCase {
  constructor(
    private readonly communityRepository: CommunityRepositoryPort,
    private readonly messageRepository: MessageRepositoryPort,
    private readonly messageIndexer: MessageIndexerPort,
  ) {}

  /**
   * Pins (adding it to the knowledge base) or unpins a message of the community, optionally
   * retagging it. Any member can do either (US-061). Unpinning keeps the tags.
   */
  async execute(input: PinMessageInput): Promise<PinnedMessage> {
    const { community } = await loadCommunityForMember(
      this.communityRepository,
      input.communityId,
      input.userId,
    );
    const existing = await this.messageRepository.findById(input.messageId);
    if (!existing || !community.findSubGroup(existing.subGroupId)) {
      throw new MessageNotFoundError();
    }

    await this.messageRepository.setPinned(existing.id, input.pinned);
    if (input.tags) await this.messageRepository.replaceTags(existing.id, input.tags, "USER");

    const message = (await this.messageRepository.findById(existing.id)) ?? existing;
    // The index carries the tags (searchable): refresh it in the background.
    const indexing = this.messageIndexer
      .index([{ ...message, communityId: community.id }])
      .catch((error: unknown) => {
        console.error(`[pin-message] indexation du message ${message.id} impossible :`, error);
      });
    return { message, indexing };
  }
}
