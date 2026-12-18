import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ImageTooLargeError,
  NotCommunityMemberError,
  NotSubGroupMemberError,
  SubGroupNotFoundError,
  UnsupportedImageError,
} from "../../domain/community.errors";
import { MAX_IMAGE_SIZE } from "../../domain/image";
import { FileUploadFailedError } from "../../provider/file-storage.errors";
import {
  makeCommunity,
  makeCommunityRepository,
  makeFileStorage,
  makeMessageIndexer,
  makeMessageRepository,
  makeMessagingProvider,
} from "../../testing/test-doubles";
import { SendMessageUseCase } from "./send-message.use-case";

const input = {
  communityId: "community-1",
  subGroupId: "sub-1",
  authorId: "user-1",
  authorToken: "user-token",
  text: "Bonjour",
};

const setup = () => {
  const communities = makeCommunityRepository();
  communities.findById.mockResolvedValue(makeCommunity());
  const messages = makeMessageRepository();
  const messaging = makeMessagingProvider();
  const indexer = makeMessageIndexer();
  const fileStorage = makeFileStorage();
  const useCase = new SendMessageUseCase(communities, messages, messaging, indexer, fileStorage);
  return { communities, messages, messaging, indexer, fileStorage, useCase };
};

describe("SendMessageUseCase", () => {
  beforeEach(() => vi.spyOn(console, "error").mockImplementation(() => {}));
  afterEach(() => vi.restoreAllMocks());

  it("stores the message, then mirrors it to the channel's bubble as the author", async () => {
    const { messages, messaging, useCase } = setup();

    const { message, delivery } = await useCase.execute(input);
    await delivery;

    expect(messages.save).toHaveBeenCalledWith({
      subGroupId: "sub-1",
      authorId: "user-1",
      text: "Bonjour",
    });
    expect(messaging.sendMessage).toHaveBeenCalledWith("user-token", "user-1", {
      bubbleId: "bubble-sub-1",
      text: "Bonjour",
    });
    expect(messages.updateRainbowSync).toHaveBeenCalledWith(
      message.id,
      "SYNCED",
      "rainbow-message-1",
    );
  });

  it("keeps the message and marks it FAILED when Rainbow rejects it", async () => {
    const { messages, messaging, useCase } = setup();
    messaging.sendMessage.mockRejectedValue(new Error("403"));

    const { message, delivery } = await useCase.execute(input);
    await expect(delivery).resolves.toBeUndefined();

    expect(messages.updateRainbowSync).toHaveBeenCalledWith(message.id, "FAILED", undefined);
  });

  it("does not flag a message Rainbow accepted as FAILED when the SYNCED update fails", async () => {
    const { messages, useCase } = setup();
    messages.updateRainbowSync.mockRejectedValue(new Error("db down"));

    const { message, delivery } = await useCase.execute(input);
    await expect(delivery).resolves.toBeUndefined();

    expect(messages.updateRainbowSync).toHaveBeenCalledTimes(1);
    expect(messages.updateRainbowSync).toHaveBeenCalledWith(
      message.id,
      "SYNCED",
      "rainbow-message-1",
    );
  });

  it("indexes the message with its community, and survives an indexer failure", async () => {
    const { indexer, useCase } = setup();
    indexer.index.mockRejectedValue(new Error("search down"));

    const { message, delivery } = await useCase.execute(input);
    await expect(delivery).resolves.toBeUndefined();

    expect(indexer.index).toHaveBeenCalledWith([{ ...message, communityId: "community-1" }]);
  });

  it("rejects non-members before storing anything", async () => {
    const { communities, messages, useCase } = setup();
    communities.findMemberRole.mockResolvedValue(null);

    await expect(useCase.execute(input)).rejects.toThrow(NotCommunityMemberError);
    expect(messages.save).not.toHaveBeenCalled();
  });

  it("rejects members who have not joined the sub-group before storing or mirroring", async () => {
    const { communities, messages, messaging, indexer, useCase } = setup();
    communities.isSubGroupMember.mockResolvedValue(false);

    await expect(useCase.execute(input)).rejects.toThrow(NotSubGroupMemberError);
    expect(messages.save).not.toHaveBeenCalled();
    expect(messaging.sendMessage).not.toHaveBeenCalled();
    expect(indexer.index).not.toHaveBeenCalled();
  });

  it("rejects a sub-group of another community", async () => {
    const { messages, useCase } = setup();

    await expect(useCase.execute({ ...input, subGroupId: "elsewhere" })).rejects.toThrow(
      SubGroupNotFoundError,
    );
    expect(messages.save).not.toHaveBeenCalled();
  });

  describe("with an image (US-054)", () => {
    const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
    const imageInput = { ...input, text: "", image: { clientName: "Vacances.PNG", data: PNG } };

    it("stores the image in Rainbow for the bubble, then saves the message with it", async () => {
      const { fileStorage, messages, useCase } = setup();

      await useCase.execute(imageInput);

      expect(fileStorage.upload).toHaveBeenCalledWith("user-token", {
        bubbleId: "bubble-sub-1",
        fileName: "Vacances.png",
        extension: "png",
        data: PNG,
      });
      expect(messages.save).toHaveBeenCalledWith({
        subGroupId: "sub-1",
        authorId: "user-1",
        text: "",
        image: {
          rainbowFileId: "rainbow-file-1",
          fileName: "Vacances.png",
          mimeType: "image/png",
          size: PNG.byteLength,
        },
      });
    });

    it("posts the image in the bubble as an attachment, announced by its name", async () => {
      const { messaging, useCase } = setup();

      const { delivery } = await useCase.execute(imageInput);
      await delivery;

      expect(messaging.sendMessage).toHaveBeenCalledWith("user-token", "user-1", {
        bubbleId: "bubble-sub-1",
        text: "📷 Vacances.png",
        attachment: {
          fileId: "rainbow-file-1",
          fileName: "Vacances.png",
          mimeType: "image/png",
          size: PNG.byteLength,
        },
      });
    });

    it("rejects a file that is not a supported image, before storing anything", async () => {
      const { fileStorage, messages, useCase } = setup();
      const svg = new TextEncoder().encode("<svg onload='alert(1)'/>");

      await expect(
        useCase.execute({ ...imageInput, image: { clientName: "x.png", data: svg } }),
      ).rejects.toThrow(UnsupportedImageError);
      expect(fileStorage.upload).not.toHaveBeenCalled();
      expect(messages.save).not.toHaveBeenCalled();
    });

    it("rejects an image over the size limit", async () => {
      const { fileStorage, useCase } = setup();
      const huge = new Uint8Array(MAX_IMAGE_SIZE + 1);
      huge.set(PNG);

      await expect(useCase.execute({ ...imageInput, image: { data: huge } })).rejects.toThrow(
        ImageTooLargeError,
      );
      expect(fileStorage.upload).not.toHaveBeenCalled();
    });

    it("saves no message when Rainbow refuses the image", async () => {
      const { fileStorage, messages, useCase } = setup();
      fileStorage.upload.mockRejectedValue(new FileUploadFailedError("quota"));

      await expect(useCase.execute(imageInput)).rejects.toThrow(FileUploadFailedError);
      expect(messages.save).not.toHaveBeenCalled();
    });

    it("checks sub-group membership before storing the image", async () => {
      const { communities, fileStorage, useCase } = setup();
      communities.isSubGroupMember.mockResolvedValue(false);

      await expect(useCase.execute(imageInput)).rejects.toThrow(NotSubGroupMemberError);
      expect(fileStorage.upload).not.toHaveBeenCalled();
    });
  });
});
