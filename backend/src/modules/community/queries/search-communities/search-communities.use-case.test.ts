import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  makeCommunity,
  makeCommunityRepository,
  makeJoinRequestRepository,
  makeMessageRepository,
} from "../../testing/test-doubles";
import { SearchCommunitiesUseCase } from "./search-communities.use-case";

const NOW = new Date("2026-12-03T12:00:00Z");
const LAST_MESSAGE = new Date("2026-12-03T09:00:00Z");

const setup = () => {
  const communities = makeCommunityRepository();
  communities.search.mockResolvedValue([
    makeCommunity({ id: "active", name: "Photo" }),
    makeCommunity({ id: "silent", name: "Photo 2" }),
  ]);
  communities.countMembers.mockResolvedValue(
    new Map([
      ["active", 23],
      ["silent", 3],
    ]),
  );
  const messages = makeMessageRepository();
  messages.getActivity.mockResolvedValue(
    new Map([["active", { messageCount: 142, activeMemberCount: 8, lastMessageAt: LAST_MESSAGE }]]),
  );
  const joinRequests = makeJoinRequestRepository();
  return {
    communities,
    messages,
    joinRequests,
    useCase: new SearchCommunitiesUseCase(communities, messages, joinRequests),
  };
};

describe("SearchCommunitiesUseCase", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns each matching community with its activity stats", async () => {
    const { useCase } = setup();

    const [result] = await useCase.execute("photo", "u1");

    expect(result?.community.id).toBe("active");
    expect(result?.stats).toEqual({
      memberCount: 23,
      activeMemberCount: 8,
      messageCount: 142,
      lastMessageAt: LAST_MESSAGE,
    });
  });

  it("reports no activity for a community that has never had a message", async () => {
    const { useCase } = setup();

    const [, silent] = await useCase.execute("photo", "u1");

    expect(silent?.stats).toEqual({
      memberCount: 3,
      activeMemberCount: 0,
      messageCount: 0,
      lastMessageAt: null,
    });
  });

  it("reports no member for a community everyone has left", async () => {
    const { communities, useCase } = setup();
    // `countMembers` leaves out a community without any membership row.
    communities.countMembers.mockResolvedValue(new Map([["silent", 3]]));

    const [active] = await useCase.execute("photo", "u1");

    expect(active?.stats.memberCount).toBe(0);
  });

  it("loads the stats of all results at once, over the last 30 days", async () => {
    const { communities, messages, useCase } = setup();

    await useCase.execute("  photo  ", "u1");

    expect(communities.search).toHaveBeenCalledWith("photo", "u1", 0, 20);
    expect(communities.countMembers).toHaveBeenCalledWith(["active", "silent"]);
    expect(messages.getActivity).toHaveBeenCalledWith(
      ["active", "silent"],
      new Date("2026-11-03T12:00:00Z"),
    );
  });

  it("lists communities for a blank term", async () => {
    const { communities, useCase } = setup();

    expect(await useCase.execute("   ", "u1")).toHaveLength(2);
    expect(communities.search).toHaveBeenCalledWith("", "u1", 0, 20);
  });

  it("asks the repository for the requested page", async () => {
    const { communities, useCase } = setup();
    await useCase.execute("photo", "u1", 2);
    expect(communities.search).toHaveBeenCalledWith("photo", "u1", 40, 20);
  });

  it("does not load stats when nothing matches", async () => {
    const { communities, messages, useCase } = setup();
    communities.search.mockResolvedValue([]);

    expect(await useCase.execute("chess", "u1")).toEqual([]);
    expect(communities.countMembers).not.toHaveBeenCalled();
    expect(messages.getActivity).not.toHaveBeenCalled();
  });

  it("flags the private communities the user already asked to join", async () => {
    const { communities, joinRequests, useCase } = setup();
    communities.search.mockResolvedValue([
      makeCommunity({ id: "public", name: "Photo" }),
      makeCommunity({ id: "asked", name: "Photo 2", isPrivate: true }),
      makeCommunity({ id: "not-asked", name: "Photo 3", isPrivate: true }),
    ]);
    joinRequests.findPendingCommunityIds.mockResolvedValue(new Set(["asked"]));

    const results = await useCase.execute("photo", "u1");

    expect(joinRequests.findPendingCommunityIds).toHaveBeenCalledWith("u1", ["asked", "not-asked"]);
    expect(results.map((result) => result.hasPendingJoinRequest)).toEqual([false, true, false]);
  });
});
