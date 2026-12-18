import { describe, expect, it } from "vitest";
import { NotCommunityMemberError, SubGroupNotFoundError } from "../../domain/community.errors";
import type { FileSearchHit } from "../../provider/file-search.port";
import { makeCommunity, makeCommunityRepository, makeFileSearch } from "../../testing/test-doubles";
import { SearchFilesUseCase } from "./search-files.use-case";

const input = { userId: "u1", q: "plan", sort: "relevance" as const, limit: 2, offset: 0 };
const empty = { results: [], total: 0, nextOffset: null };

const hit = (overrides: Partial<FileSearchHit> = {}): FileSearchHit => ({
  id: "m1",
  communityId: "community-1",
  subGroupId: "sub-1",
  authorId: "u2",
  authorPseudo: "bob",
  createdAt: new Date("2026-10-23T10:00:00Z"),
  attachment: {
    name: [{ text: "plan.pdf", highlighted: true }],
    mimeType: "application/pdf",
    size: 10,
    category: "pdf",
  },
  ...overrides,
});

const setup = () => {
  const communities = makeCommunityRepository();
  const chess = makeCommunity();
  const go = makeCommunity({ id: "community-2", name: "Go club", withGeneral: false });
  communities.listForUser.mockResolvedValue([chess, go]);
  communities.findById.mockResolvedValue(chess);
  communities.listJoinedSubGroupIdsForUser.mockResolvedValue(["sub-1", "general", "x-other"]);
  const search = makeFileSearch();
  return { communities, search, useCase: new SearchFilesUseCase(communities, search) };
};

describe("SearchFilesUseCase", () => {
  it("searches only the channels the user joined", async () => {
    const { search, useCase } = setup();
    search.search.mockResolvedValue({ hits: [hit()], total: 5 });

    const page = await useCase.execute(input);

    expect(search.search).toHaveBeenCalledWith({
      query: "plan",
      subGroupIds: ["sub-1", "general"],
      category: undefined,
      sort: "relevance",
      limit: 2,
      offset: 0,
    });
    expect(page.results.map((r) => [r.id, r.communityName, r.subGroupName])).toEqual([
      ["m1", "Chess club", "Openings"],
    ]);
  });

  it("narrows to a joined channel", async () => {
    const { search, useCase } = setup();
    await useCase.execute({ ...input, communityId: "community-1", subGroupId: "sub-1" });
    expect(search.search.mock.calls[0]?.[0].subGroupIds).toEqual(["sub-1"]);
  });

  it("returns nothing for a channel the user hasn't joined", async () => {
    const { search, communities, useCase } = setup();
    communities.listJoinedSubGroupIdsForUser.mockResolvedValue(["general"]);
    const page = await useCase.execute({
      ...input,
      communityId: "community-1",
      subGroupId: "sub-1",
    });
    expect(page).toEqual(empty);
    expect(search.search).not.toHaveBeenCalled();
  });

  it("returns nothing when the user joined no channel", async () => {
    const { search, communities, useCase } = setup();
    communities.listJoinedSubGroupIdsForUser.mockResolvedValue([]);
    expect(await useCase.execute(input)).toEqual(empty);
    expect(search.search).not.toHaveBeenCalled();
  });

  it("lists the most recent files without a query", async () => {
    const { search, useCase } = setup();
    await useCase.execute({ ...input, q: "" });
    expect(search.search).toHaveBeenCalledWith(
      expect.objectContaining({ query: "", sort: "recent" }),
    );
  });

  it("rejects an unknown channel", async () => {
    const { useCase } = setup();
    await expect(
      useCase.execute({ ...input, communityId: "community-1", subGroupId: "nope" }),
    ).rejects.toBeInstanceOf(SubGroupNotFoundError);
  });

  it("rejects a community the user isn't in", async () => {
    const { communities, useCase } = setup();
    communities.findById.mockResolvedValue(makeCommunity());
    communities.findMemberRole.mockResolvedValue(null);
    await expect(useCase.execute({ ...input, communityId: "community-1" })).rejects.toBeInstanceOf(
      NotCommunityMemberError,
    );
  });

  it("passes the file type", async () => {
    const { search, useCase } = setup();
    await useCase.execute({ ...input, type: "pdf" });
    expect(search.search).toHaveBeenCalledWith(expect.objectContaining({ category: "pdf" }));
  });

  it("drops hits whose channel is gone", async () => {
    const { search, useCase } = setup();
    search.search.mockResolvedValue({
      hits: [hit({ communityId: "left" }), hit({ id: "m2", subGroupId: "deleted" })],
      total: 2,
    });
    expect((await useCase.execute(input)).results).toEqual([]);
  });
});
