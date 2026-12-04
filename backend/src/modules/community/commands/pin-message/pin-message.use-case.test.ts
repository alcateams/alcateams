import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MessageNotFoundError, NotCommunityMemberError } from "../../domain/community.errors";
import {
  makeCommunity,
  makeCommunityRepository,
  makeMessage,
  makeMessageIndexer,
  makeMessageRepository,
} from "../../testing/test-doubles";
import { PinMessageUseCase } from "./pin-message.use-case";

const input = { communityId: "community-1", messageId: "message-1", userId: "u1", pinned: true };

const setup = () => {
  const communities = makeCommunityRepository();
  communities.findById.mockResolvedValue(makeCommunity());
  const messages = makeMessageRepository();
  const indexer = makeMessageIndexer();
  const useCase = new PinMessageUseCase(communities, messages, indexer);
  return { communities, messages, indexer, useCase };
};

describe("PinMessageUseCase", () => {
  beforeEach(() => vi.spyOn(console, "error").mockImplementation(() => {}));
  afterEach(() => vi.restoreAllMocks());

  it("pins and retags the message as a member, then re-indexes it", async () => {
    const { messages, indexer, useCase } = setup();
    const pinned = makeMessage({
      pinnedAt: new Date(),
      tags: [{ name: "ouverture", source: "USER" }],
    });
    messages.findById.mockResolvedValueOnce(makeMessage()).mockResolvedValueOnce(pinned);

    const { message, indexing } = await useCase.execute({ ...input, tags: ["ouverture"] });
    await indexing;

    expect(messages.setPinned).toHaveBeenCalledWith("message-1", true);
    expect(messages.replaceTags).toHaveBeenCalledWith("message-1", ["ouverture"], "USER");
    expect(message).toBe(pinned);
    expect(indexer.index).toHaveBeenCalledWith([{ ...pinned, communityId: "community-1" }]);
  });

  it("unpins without touching the tags, and survives an indexer failure", async () => {
    const { messages, indexer, useCase } = setup();
    indexer.index.mockRejectedValue(new Error("search down"));

    const { indexing } = await useCase.execute({ ...input, pinned: false });
    await expect(indexing).resolves.toBeUndefined();

    expect(messages.setPinned).toHaveBeenCalledWith("message-1", false);
    expect(messages.replaceTags).not.toHaveBeenCalled();
  });

  it("rejects a message of another community", async () => {
    const { messages, useCase } = setup();
    messages.findById.mockResolvedValue(makeMessage({ subGroupId: "elsewhere" }));

    await expect(useCase.execute(input)).rejects.toThrow(MessageNotFoundError);
    expect(messages.setPinned).not.toHaveBeenCalled();
  });

  it("rejects an unknown message", async () => {
    const { messages, useCase } = setup();
    messages.findById.mockResolvedValue(null);

    await expect(useCase.execute(input)).rejects.toThrow(MessageNotFoundError);
  });

  it("rejects non-members", async () => {
    const { communities, messages, useCase } = setup();
    communities.findMemberRole.mockResolvedValue(null);

    await expect(useCase.execute(input)).rejects.toThrow(NotCommunityMemberError);
    expect(messages.setPinned).not.toHaveBeenCalled();
  });
});
