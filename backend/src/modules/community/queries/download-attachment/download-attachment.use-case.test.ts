import { describe, expect, it } from "vitest";
import { AttachmentNotFoundError, NotCommunityMemberError } from "../../domain/community.errors";
import type { MessageProps } from "../../domain/message.types";
import {
  ADMIN,
  makeAdminSession,
  makeCommunity,
  makeCommunityRepository,
  makeFileStorage,
  makeMessage,
  makeMessageRepository,
} from "../../testing/test-doubles";
import { DownloadAttachmentUseCase } from "./download-attachment.use-case";

const attachment = {
  fileId: "rainbow-file-1",
  name: "programme.pdf",
  size: 7,
  mimeType: "application/pdf",
};

const setup = (options: { isMember?: boolean; message?: MessageProps | null } = {}) => {
  const communities = makeCommunityRepository();
  communities.findById.mockResolvedValue(makeCommunity());
  communities.findMemberRole.mockResolvedValue(options.isMember === false ? null : "MEMBER");
  communities.isSubGroupMember.mockResolvedValue(true);
  const messages = makeMessageRepository();
  messages.findById.mockResolvedValue(
    options.message === undefined ? makeMessage({ attachment }) : options.message,
  );
  const files = makeFileStorage();
  const useCase = new DownloadAttachmentUseCase(communities, messages, files, makeAdminSession());
  const run = () =>
    useCase.execute({
      communityId: "community-1",
      subGroupId: "sub-1",
      messageId: "message-1",
      userId: "user-2",
    });
  return { files, run };
};

describe("DownloadAttachmentUseCase", () => {
  it("rejects someone outside the community (403)", async () => {
    const { run } = setup({ isMember: false });
    await expect(run()).rejects.toBeInstanceOf(NotCommunityMemberError);
  });

  it("reports a message without a file as missing (404)", async () => {
    const { run } = setup({ message: makeMessage() });
    await expect(run()).rejects.toBeInstanceOf(AttachmentNotFoundError);
  });

  it("reports a message of another channel as missing (404)", async () => {
    const { run } = setup({ message: makeMessage({ subGroupId: "other", attachment }) });
    await expect(run()).rejects.toBeInstanceOf(AttachmentNotFoundError);
  });

  it("reads the file from Rainbow with the admin account", async () => {
    const { files, run } = setup();

    await expect(run()).resolves.toEqual({
      name: "programme.pdf",
      mimeType: "application/pdf",
      content: Buffer.from("contenu"),
    });
    expect(files.download).toHaveBeenCalledWith(ADMIN.token, "rainbow-file-1", 7);
  });
});
