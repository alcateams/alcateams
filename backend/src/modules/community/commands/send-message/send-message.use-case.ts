import type { MessageAttachment, MessageProps } from "../../domain/message.types";
import type { CommunityRepositoryPort } from "../../database/community.repository.port";
import type { MessageRepositoryPort } from "../../database/message.repository.port";
import type { FileStoragePort, IncomingFile } from "../../provider/file-storage.port";
import type { MessageIndexerPort } from "../../provider/message-indexer.port";
import type { MessagingProviderPort } from "../../provider/messaging-provider.port";
import { loadSubGroupForMember } from "../../services/community-access";

interface SendMessageInput {
  communityId: string;
  subGroupId: string;
  authorId: string;
  authorToken: string;
  /** May be empty when a file is attached. */
  text: string;
  /** An optional attached file (US-053), already checked against the size limit. */
  file?: IncomingFile;
}

export interface SentMessage {
  message: MessageProps;
  /** Settles once the message is mirrored to Rainbow and indexed. Never rejects. */
  delivery: Promise<void>;
}

export class SendMessageUseCase {
  constructor(
    private readonly communityRepository: CommunityRepositoryPort,
    private readonly messageRepository: MessageRepositoryPort,
    private readonly messagingProvider: MessagingProviderPort,
    private readonly messageIndexer: MessageIndexerPort,
    private readonly fileStorage: FileStoragePort,
  ) {}

  /**
   * Stores the message, which makes it visible to the community right away, then mirrors it to
   * the channel's Rainbow bubble and the search index in the background: the database is the
   * source of truth, and Rainbow's S2S round-trips would otherwise delay the author.
   *
   * An attached file is the exception: it is stored in Rainbow (shared with the bubble) before
   * the message, so a message never links to a file that doesn't exist. If the message then
   * can't be saved, the stored file is deleted again.
   */
  async execute(input: SendMessageInput): Promise<SentMessage> {
    const { community, subGroup } = await loadSubGroupForMember(
      this.communityRepository,
      input.communityId,
      input.subGroupId,
      input.authorId,
    );

    const attachment = input.file
      ? await this.storeFile(input.authorToken, subGroup.rainbowBubbleId, input.file)
      : undefined;

    let message: MessageProps;
    try {
      message = await this.messageRepository.save({
        subGroupId: subGroup.id,
        authorId: input.authorId,
        text: input.text,
        attachment,
      });
    } catch (error) {
      if (attachment) await this.discardFile(input.authorToken, attachment.fileId);
      throw error;
    }

    const delivery = Promise.all([
      this.mirrorToRainbow(message, subGroup.rainbowBubbleId, input.authorToken),
      this.index(message, community.id),
    ]).then(() => undefined);

    return { message, delivery };
  }

  private async mirrorToRainbow(
    message: MessageProps,
    bubbleId: string,
    authorToken: string,
  ): Promise<void> {
    let rainbowMessageId: string;
    try {
      rainbowMessageId = await this.messagingProvider.sendMessage(authorToken, message.authorId, {
        bubbleId,
        text: rainbowBody(message),
      });
    } catch (error) {
      console.error(`[send-message] envoi du message ${message.id} à Rainbow impossible :`, error);
      await this.setSyncStatus(message.id, "FAILED");
      return;
    }
    // Rainbow has the message: a failure here must not flag it as undelivered.
    await this.setSyncStatus(message.id, "SYNCED", rainbowMessageId);
  }

  private async setSyncStatus(
    messageId: string,
    status: "SYNCED" | "FAILED",
    rainbowMessageId?: string,
  ): Promise<void> {
    await this.messageRepository
      .updateRainbowSync(messageId, status, rainbowMessageId)
      .catch((error: unknown) => {
        console.error(`[send-message] statut du message ${messageId} non mis à jour :`, error);
      });
  }

  private async storeFile(
    authorToken: string,
    bubbleId: string,
    file: IncomingFile,
  ): Promise<MessageAttachment> {
    const fileId = await this.fileStorage.uploadToBubble(authorToken, bubbleId, file);
    return { fileId, name: file.name, size: file.size, mimeType: file.mimeType };
  }

  private async discardFile(authorToken: string, fileId: string): Promise<void> {
    await this.fileStorage.remove(authorToken, fileId).catch((error: unknown) => {
      console.error(`[send-message] suppression du fichier orphelin ${fileId} impossible :`, error);
    });
  }

  private async index(message: MessageProps, communityId: string): Promise<void> {
    await this.messageIndexer.index([{ ...message, communityId }]).catch((error: unknown) => {
      console.error(`[send-message] indexation du message ${message.id} impossible :`, error);
    });
  }
}

/**
 * Text posted to the Rainbow bubble. Rainbow only shows a file inline when it is sent over XMPP,
 * which this server doesn't use: the file is shared with the bubble, and its name is added to
 * the text so Rainbow users know a file came with the message.
 */
function rainbowBody(message: MessageProps): string {
  if (!message.attachment) return message.text;
  const fileLine = `📎 ${message.attachment.name}`;
  return message.text ? `${message.text}\n${fileLine}` : fileLine;
}
