import { describe, expect, it, vi } from "vitest";
import {
  FaqEntryNotFoundError,
  NotCommunityMemberError,
  NotCommunityModeratorError,
} from "../../domain/community.errors";
import {
  makeCommunity,
  makeCommunityRepository,
  makeFaqIndexer,
  makeFaqRepository,
} from "../../testing/test-doubles";
import { ManageFaqUseCase } from "./manage-faq.use-case";

const content = { question: "Q ?", answer: "R." };
const input = { communityId: "community-1", userId: "u1", ...content };

const setup = (role: "MODERATOR" | "COMODERATOR" | "MEMBER" | null = "MODERATOR") => {
  const communities = makeCommunityRepository();
  communities.findById.mockResolvedValue(makeCommunity());
  communities.findMemberRole.mockResolvedValue(role);
  const faq = makeFaqRepository();
  const indexer = makeFaqIndexer();
  return { faq, indexer, useCase: new ManageFaqUseCase(communities, faq, indexer) };
};

describe("ManageFaqUseCase", () => {
  it.each(["MODERATOR", "COMODERATOR"] as const)("lets a %s write the FAQ", async (role) => {
    const { faq, useCase } = setup(role);

    await useCase.create(input);

    expect(faq.create).toHaveBeenCalledWith("community-1", content, "USER");
  });

  it("forbids plain members and non-members from writing", async () => {
    const member = setup("MEMBER");
    await expect(member.useCase.create(input)).rejects.toThrow(NotCommunityModeratorError);
    await expect(member.useCase.delete({ ...input, entryId: "faq-1" })).rejects.toThrow(
      NotCommunityModeratorError,
    );
    expect(member.faq.create).not.toHaveBeenCalled();
    expect(member.faq.delete).not.toHaveBeenCalled();

    const outsider = setup(null);
    await expect(outsider.useCase.create(input)).rejects.toThrow(NotCommunityMemberError);
  });

  it("marks an edited entry as written by a member, even if a model wrote it", async () => {
    const { faq, useCase } = setup();

    const entry = await useCase.update({ ...input, entryId: "faq-1" });

    expect(faq.update).toHaveBeenCalledWith("community-1", "faq-1", content, "USER");
    expect(entry.source).toBe("USER");
  });

  it("reports an entry missing from the community", async () => {
    const { faq, useCase } = setup();
    faq.update.mockResolvedValue(null);
    faq.delete.mockResolvedValue(false);

    await expect(useCase.update({ ...input, entryId: "x" })).rejects.toThrow(FaqEntryNotFoundError);
    await expect(useCase.delete({ ...input, entryId: "x" })).rejects.toThrow(FaqEntryNotFoundError);
  });

  it("indexes created and edited entries, and removes deleted ones", async () => {
    const { indexer, useCase } = setup();

    const created = await useCase.create(input);
    const updated = await useCase.update({ ...input, entryId: "faq-1" });
    await useCase.delete({ ...input, entryId: "faq-1" });

    expect(indexer.index).toHaveBeenNthCalledWith(1, [
      expect.objectContaining({ id: created.id, communityId: "community-1", question: "Q ?" }),
    ]);
    expect(indexer.index).toHaveBeenNthCalledWith(2, [expect.objectContaining({ id: updated.id })]);
    expect(indexer.remove).toHaveBeenCalledWith("faq-1");
  });

  it("does not index when the write is refused or the entry is missing", async () => {
    const member = setup("MEMBER");
    await expect(member.useCase.create(input)).rejects.toThrow();
    const { faq, indexer, useCase } = setup();
    faq.update.mockResolvedValue(null);
    faq.delete.mockResolvedValue(false);
    await expect(useCase.update({ ...input, entryId: "x" })).rejects.toThrow();
    await expect(useCase.delete({ ...input, entryId: "x" })).rejects.toThrow();
    expect(member.indexer.index).not.toHaveBeenCalled();
    expect(indexer.index).not.toHaveBeenCalled();
    expect(indexer.remove).not.toHaveBeenCalled();
  });

  it("still succeeds when the search engine fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { indexer, useCase } = setup();
    indexer.index.mockRejectedValue(new Error("down"));
    indexer.remove.mockRejectedValue(new Error("down"));

    await expect(useCase.create(input)).resolves.toBeDefined();
    await expect(useCase.delete({ ...input, entryId: "faq-1" })).resolves.toBeUndefined();
  });
});
