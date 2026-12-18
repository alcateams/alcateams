import type { AdminSessionPort } from "../../../auth/admin-session.port";
import type { CommunityRepositoryPort } from "../../database/community.repository.port";
import type { MessageRepositoryPort } from "../../database/message.repository.port";
import { AttachmentNotFoundError } from "../../domain/community.errors";
import type { FileStoragePort } from "../../provider/file-storage.port";
import { loadSubGroupForMember } from "../../services/community-access";

interface DownloadAttachmentInput {
  communityId: string;
  subGroupId: string;
  messageId: string;
  userId: string;
}

export interface DownloadedAttachment {
  name: string;
  mimeType: string;
  content: Buffer;
}

/**
 * Serves the file attached to a message (US-053) to the members of its channel, the same people
 * who can read the message. The file is read from Rainbow with the admin account, a member of
 * every bubble: our database decides who may read it, not each user's Rainbow bubble membership
 * (which is synced best effort).
 */
export class DownloadAttachmentUseCase {
  constructor(
    private readonly communityRepository: CommunityRepositoryPort,
    private readonly messageRepository: Pick<MessageRepositoryPort, "findById">,
    private readonly fileStorage: Pick<FileStoragePort, "download">,
    private readonly adminSession: AdminSessionPort,
  ) {}

  async execute(input: DownloadAttachmentInput): Promise<DownloadedAttachment> {
    const { subGroup } = await loadSubGroupForMember(
      this.communityRepository,
      input.communityId,
      input.subGroupId,
      input.userId,
    );

    const message = await this.messageRepository.findById(input.messageId);
    // A message of another channel is reported as missing rather than forbidden.
    if (!message || message.subGroupId !== subGroup.id || !message.attachment) {
      throw new AttachmentNotFoundError();
    }

    const { token } = await this.adminSession.getAdminSession();
    const { fileId, name, mimeType, size } = message.attachment;
    const content = await this.fileStorage.download(token, fileId, size);
    return { name, mimeType, content };
  }
}
