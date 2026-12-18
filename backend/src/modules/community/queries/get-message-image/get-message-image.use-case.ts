import type { AdminSessionPort } from "../../../auth/admin-session.port";
import type { CommunityRepositoryPort } from "../../database/community.repository.port";
import type { MessageRepositoryPort } from "../../database/message.repository.port";
import { MessageNotFoundError } from "../../domain/community.errors";
import type { FileStoragePort } from "../../provider/file-storage.port";
import { loadSubGroupForMember } from "../../services/community-access";

interface GetMessageImageInput {
  communityId: string;
  subGroupId: string;
  messageId: string;
  userId: string;
}

export interface MessageImageContent {
  data: Uint8Array;
  mimeType: string;
  fileName: string;
}

export class GetMessageImageUseCase {
  constructor(
    private readonly communityRepository: CommunityRepositoryPort,
    private readonly messageRepository: MessageRepositoryPort,
    private readonly fileStorage: FileStoragePort,
    private readonly adminSession: AdminSessionPort,
  ) {}

  /**
   * Returns the image shared in a message, to members of its sub-group only. The bytes are read
   * from Rainbow with the admin session: the admin moderates every bubble, so it can see every
   * file shared with one, even when adding the member to the bubble failed.
   */
  async execute(input: GetMessageImageInput): Promise<MessageImageContent> {
    await loadSubGroupForMember(
      this.communityRepository,
      input.communityId,
      input.subGroupId,
      input.userId,
    );

    const message = await this.messageRepository.findById(input.messageId);
    // A message of another sub-group is reported as missing rather than leaked.
    if (!message?.image || message.subGroupId !== input.subGroupId) {
      throw new MessageNotFoundError();
    }

    const admin = await this.adminSession.getAdminSession();
    const data = await this.fileStorage.download(admin.token, message.image.rainbowFileId);
    return { data, mimeType: message.image.mimeType, fileName: message.image.fileName };
  }
}
