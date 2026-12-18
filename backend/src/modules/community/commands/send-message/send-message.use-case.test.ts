import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  NotCommunityMemberError,
  NotSubGroupMemberError,
  SubGroupNotFoundError,
} from "../../domain/community.errors";
import {
  makeCommunity,
  makeCommunityRepository,
  makeFileStorage,
  makeMessage,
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
  const files = makeFileStorage();
  const useCase = new SendMessageUseCase(communities, messages, messaging, indexer, files);
  return { communities, messages, messaging, indexer, files, useCase };
};

const pdf = {
  name: "programme.pdf",
  mimeType: "application/pdf",
  size: 7,
  content: Buffer.from("contenu"),
};

describe("SendMessageUseCase", () => {
  beforeEach(() => vi.spyOn(console, "error").mockImplementation(() => {}));
  afterEach(() => vi.restoreAllMocks());

  describe("with an attached file (US-053)", () => {
    it("stores the file in Rainbow shared with the bubble, then the message", async () => {
      const { messages, messaging, files, useCase } = setup();
      const attachment = {
        fileId: "rainbow-file-1",
        name: "programme.pdf",
        size: 7,
        mimeType: "application/pdf",
      };
      messages.save.mockResolvedValue(makeMessage({ text: "", attachment }));

      const { delivery } = await useCase.execute({ ...input, text: "", file: pdf });
      await delivery;

      expect(files.uploadToBubble).toHaveBeenCalledWith("user-token", "bubble-sub-1", pdf);
      expect(messages.save).toHaveBeenCalledWith(expect.objectContaining({ text: "", attachment }));
      // Rainbow gets the stored file's reference, so its clients show a downloadable card.
      expect(messaging.sendMessage).toHaveBeenCalledWith("user-token", "user-1", {
        bubbleId: "bubble-sub-1",
        text: "",
        attachment,
      });
    });

    it("deletes the stored file when the message can't be saved", async () => {
      const { messages, files, useCase } = setup();
      messages.save.mockRejectedValue(new Error("db down"));

      await expect(useCase.execute({ ...input, file: pdf })).rejects.toThrow("db down");
      expect(files.remove).toHaveBeenCalledWith("user-token", "rainbow-file-1");
    });

    it("saves nothing when Rainbow refuses the file", async () => {
      const { messages, files, useCase } = setup();
      files.uploadToBubble.mockRejectedValue(new Error("quota"));

      await expect(useCase.execute({ ...input, file: pdf })).rejects.toThrow("quota");
      expect(messages.save).not.toHaveBeenCalled();
    });
    it("stores a real image with its detected type, so it is shown inline (US-054)", async () => {
      const { messages, files, useCase } = setup();
      const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
      const photo = { name: "photo", mimeType: "application/octet-stream", size: 10, content: png };

      await useCase.execute({ ...input, text: "", file: photo });

      expect(files.uploadToBubble).toHaveBeenCalledWith("user-token", "bubble-sub-1", {
        ...photo,
        mimeType: "image/png",
      });
      expect(messages.save).toHaveBeenCalledWith(
        expect.objectContaining({ attachment: expect.objectContaining({ mimeType: "image/png" }) }),
      );
    });

    it("does not let a file pass for an image its content doesn't match (US-054)", async () => {
      const { files, useCase } = setup();

      await useCase.execute({ ...input, file: { ...pdf, mimeType: "image/png" } });

      expect(files.uploadToBubble).toHaveBeenCalledWith(
        "user-token",
        "bubble-sub-1",
        expect.objectContaining({ mimeType: "application/octet-stream" }),
      );
    });
  });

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
});
