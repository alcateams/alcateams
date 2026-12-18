import { describe, expect, it, vi } from "vitest";
import { NotCommunityMemberError, SubGroupNotFoundError } from "../../domain/community.errors";
import { MessageSearchUnavailableError } from "../../provider/message-search.errors";
import type { FaqSearchHit } from "../../provider/faq-search.port";
import type { MessageSearchHit } from "../../provider/message-search.port";
import {
  makeCommunity,
  makeCommunityRepository,
  makeFaqSearch,
  makeMessageSearch,
} from "../../testing/test-doubles";
import { SearchMessagesUseCase } from "./search-messages.use-case";

const input = { userId: "u1", q: "ouverture", sort: "relevance" as const, limit: 2, offset: 0 };

const hit = (overrides: Partial<MessageSearchHit> = {}): MessageSearchHit => ({
  id: "m1",
  communityId: "community-1",
  subGroupId: "sub-1",
  authorId: "u2",
  authorPseudo: "bob",
  createdAt: new Date("2026-10-23T10:00:00Z"),
  pinned: false,
  snippet: [{ text: "ouverture", highlighted: true }],
  ...overrides,
});

const faqHit = (overrides: Partial<FaqSearchHit> = {}): FaqSearchHit => ({
  id: "f1",
  communityId: "community-1",
  question: [{ text: "Ouverture ?", highlighted: true }],
  answer: [{ text: "Jouez e4.", highlighted: false }],
  ...overrides,
});

const setup = () => {
  const communities = makeCommunityRepository();
  const chess = makeCommunity();
  const go = makeCommunity({ id: "community-2", name: "Go club" });
  communities.listForUser.mockResolvedValue([chess, go]);
  communities.findById.mockResolvedValue(chess);
  const search = makeMessageSearch();
  const faq = makeFaqSearch();
  return { communities, search, faq, useCase: new SearchMessagesUseCase(communities, search, faq) };
};

describe("SearchMessagesUseCase", () => {
  it("searches every community the user belongs to and names each result's place", async () => {
    const { search, useCase } = setup();
    search.search.mockResolvedValue({
      hits: [hit(), hit({ id: "m2", communityId: "community-2", subGroupId: "general" })],
      total: 5,
    });

    const page = await useCase.execute(input);

    expect(search.search).toHaveBeenCalledWith({
      query: "ouverture",
      communityIds: ["community-1", "community-2"],
      subGroupId: undefined,
      sort: "relevance",
      limit: 2,
      offset: 0,
    });
    expect(page.results.map((r) => [r.id, r.communityName, r.subGroupName])).toEqual([
      ["m1", "Chess club", "Openings"],
      ["m2", "Go club", "Général"],
    ]);
    expect(page.nextOffset).toBe(2);
  });

  it("drops hits whose community or channel is no longer accessible", async () => {
    const { search, useCase } = setup();
    search.search.mockResolvedValue({
      hits: [hit({ communityId: "left" }), hit({ id: "m2", subGroupId: "deleted" })],
      total: 2,
    });

    const page = await useCase.execute(input);

    expect(page.results).toEqual([]);
    expect(page.nextOffset).toBeNull();
  });

  it("narrows the search to one channel of a community the user belongs to", async () => {
    const { communities, search, useCase } = setup();

    await useCase.execute({ ...input, communityId: "community-1", subGroupId: "sub-1" });

    expect(communities.listForUser).not.toHaveBeenCalled();
    expect(search.search).toHaveBeenCalledWith(
      expect.objectContaining({ communityIds: ["community-1"], subGroupId: "sub-1" }),
    );
  });

  it("rejects a community the user is not a member of", async () => {
    const { communities, search, useCase } = setup();
    communities.findMemberRole.mockResolvedValue(null);

    await expect(useCase.execute({ ...input, communityId: "community-1" })).rejects.toThrow(
      NotCommunityMemberError,
    );
    expect(search.search).not.toHaveBeenCalled();
  });

  it("rejects a channel of another community", async () => {
    const { useCase } = setup();

    await expect(
      useCase.execute({ ...input, communityId: "community-1", subGroupId: "elsewhere" }),
    ).rejects.toThrow(SubGroupNotFoundError);
  });

  it("puts the matching FAQ entries of the user's communities first, on the first page", async () => {
    const { faq, useCase } = setup();
    faq.search.mockResolvedValue([faqHit(), faqHit({ id: "f2", communityId: "left" })]);

    const page = await useCase.execute(input);

    expect(faq.search).toHaveBeenCalledWith({
      query: "ouverture",
      communityIds: ["community-1", "community-2"],
      limit: 3,
    });
    expect(page.faq.map((entry) => [entry.id, entry.communityName])).toEqual([
      ["f1", "Chess club"],
    ]);
  });

  it("skips the FAQ on later pages and when a channel is selected", async () => {
    const { faq, useCase } = setup();

    const later = await useCase.execute({ ...input, offset: 2 });
    const channel = await useCase.execute({
      ...input,
      communityId: "community-1",
      subGroupId: "sub-1",
    });

    expect(faq.search).not.toHaveBeenCalled();
    expect(later.faq).toEqual([]);
    expect(channel.faq).toEqual([]);
  });

  it("still returns the messages when the FAQ search fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { search, faq, useCase } = setup();
    search.search.mockResolvedValue({ hits: [hit()], total: 1 });
    faq.search.mockRejectedValue(new Error("down"));

    const page = await useCase.execute(input);

    expect(page.faq).toEqual([]);
    expect(page.results).toHaveLength(1);
  });

  it("does not log again an engine outage the adapter already reported", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const { faq, useCase } = setup();
    faq.search.mockRejectedValue(new MessageSearchUnavailableError());

    await useCase.execute(input);

    expect(logged).not.toHaveBeenCalled();
  });
});
