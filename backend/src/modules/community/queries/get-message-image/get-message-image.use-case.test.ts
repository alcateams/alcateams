import { describe, expect, it } from "vitest";
import { MessageNotFoundError, NotSubGroupMemberError } from "../../domain/community.errors";
import {
  ADMIN,
  makeAdminSession,
  makeCommunity,
  makeCommunityRepository,
  makeFileStorage,
  makeMessage,
  makeMessageRepository,
} from "../../testing/test-doubles";
import { GetMessageImageUseCase } from "./get-message-image.use-case";

const IMAGE = { rainbowFileId: "file-1", fileName: "photo.png", mimeType: "image/png", size: 3 };
const input = {
  communityId: "community-1",
  subGroupId: "sub-1",
  messageId: "message-1",
  userId: "u1",
};

const setup = () => {
  const communities = makeCommunityRepository();
  communities.findById.mockResolvedValue(makeCommunity());
  const messages = makeMessageRepository();
  messages.findById.mockResolvedValue(makeMessage({ image: IMAGE }));
  const fileStorage = makeFileStorage();
  const useCase = new GetMessageImageUseCase(
    communities,
    messages,
    fileStorage,
    makeAdminSession(),
  );
  return { communities, messages, fileStorage, useCase };
};

describe("GetMessageImageUseCase", () => {
  it("reads the image from Rainbow with the admin session, typed as stored", async () => {
    const { fileStorage, useCase } = setup();

    await expect(useCase.execute(input)).resolves.toEqual({
      data: new Uint8Array([1, 2, 3]),
      mimeType: "image/png",
      fileName: "photo.png",
    });
    expect(fileStorage.download).toHaveBeenCalledWith(ADMIN.token, "file-1");
  });

  it("only serves members of the sub-group", async () => {
    const { communities, fileStorage, useCase } = setup();
    communities.isSubGroupMember.mockResolvedValue(false);

    await expect(useCase.execute(input)).rejects.toThrow(NotSubGroupMemberError);
    expect(fileStorage.download).not.toHaveBeenCalled();
  });

  it("reports a message without image as missing", async () => {
    const { messages, useCase } = setup();
    messages.findById.mockResolvedValue(makeMessage({ image: null }));

    await expect(useCase.execute(input)).rejects.toThrow(MessageNotFoundError);
  });

  it("does not serve the image of another sub-group's message", async () => {
    const { messages, fileStorage, useCase } = setup();
    messages.findById.mockResolvedValue(makeMessage({ subGroupId: "other", image: IMAGE }));

    await expect(useCase.execute(input)).rejects.toThrow(MessageNotFoundError);
    expect(fileStorage.download).not.toHaveBeenCalled();
  });
});
