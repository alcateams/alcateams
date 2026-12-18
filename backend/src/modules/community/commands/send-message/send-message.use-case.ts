import { ImageTooLargeError, UnsupportedImageError } from "../../domain/community.errors";
import { detectImageType, imageFileName, MAX_IMAGE_SIZE } from "../../domain/image";
import type { MessageImage, MessageProps } from "../../domain/message.types";
import type { CommunityRepositoryPort } from "../../database/community.repository.port";
import type { MessageRepositoryPort } from "../../database/message.repository.port";
import type { FileStoragePort } from "../../provider/file-storage.port";
import type { MessageIndexerPort } from "../../provider/message-indexer.port";
import type { MessagingProviderPort } from "../../provider/messaging-provider.port";
import { loadSubGroupForMember } from "../../services/community-access";

interface SendMessageInput {
  communityId: string;
  subGroupId: string;
  authorId: string;
  authorToken: string;
  text: string;
  /** An image to share (US-054); `text` may then be empty. */
  image?: { clientName?: string; data: Uint8Array };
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
   * An image is the exception: its bytes are only kept in Rainbow's file storage, shared with
   * the bubble, so it is stored there first, and the message is only saved once that worked.
   */
  async execute(input: SendMessageInput): Promise<SentMessage> {
    const { community, subGroup } = await loadSubGroupForMember(
      this.communityRepository,
      input.communityId,
      input.subGroupId,
      input.authorId,
    );

    const image =
      input.image &&
      (await this.storeImage(input.image, subGroup.rainbowBubbleId, input.authorToken));

    const message = await this.messageRepository.save({
      subGroupId: subGroup.id,
      authorId: input.authorId,
      text: input.text,
      ...(image && { image }),
    });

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
        // Rainbow needs a body: an image shared without text is announced by its name.
        text: message.text || (message.image ? `📷 ${message.image.fileName}` : ""),
        ...(message.image && {
          attachment: {
            fileId: message.image.rainbowFileId,
            fileName: message.image.fileName,
            mimeType: message.image.mimeType,
            size: message.image.size,
          },
        }),
      });
    } catch (error) {
      console.error(`[send-message] envoi du message ${message.id} à Rainbow impossible :`, error);
      await this.setSyncStatus(message.id, "FAILED");
      return;
    }
    // Rainbow has the message: a failure here must not flag it as undelivered.
    await this.setSyncStatus(message.id, "SYNCED", rainbowMessageId);
  }

  /** Checks the image is one we support, then stores it in Rainbow as the author. */
  private async storeImage(
    image: NonNullable<SendMessageInput["image"]>,
    bubbleId: string,
    authorToken: string,
  ): Promise<MessageImage> {
    if (image.data.byteLength > MAX_IMAGE_SIZE) {
      throw new ImageTooLargeError(MAX_IMAGE_SIZE / (1024 * 1024));
    }
    const type = detectImageType(image.data);
    if (!type) throw new UnsupportedImageError();

    const fileName = imageFileName(image.clientName, type);
    const rainbowFileId = await this.fileStorage.upload(authorToken, {
      bubbleId,
      fileName,
      extension: type.extension,
      data: image.data,
    });
    return { rainbowFileId, fileName, mimeType: type.mimeType, size: image.data.byteLength };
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

  private async index(message: MessageProps, communityId: string): Promise<void> {
    await this.messageIndexer.index([{ ...message, communityId }]).catch((error: unknown) => {
      console.error(`[send-message] indexation du message ${message.id} impossible :`, error);
    });
  }
}
