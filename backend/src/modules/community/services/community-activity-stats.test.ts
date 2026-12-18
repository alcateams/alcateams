import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { makeCommunityRepository, makeMessageRepository } from "../testing/test-doubles";
import { loadActivityStats } from "./community-activity-stats";

const NOW = new Date("2026-12-03T12:00:00Z");
const LAST_MESSAGE = new Date("2026-12-03T09:00:00Z");

const setup = () => {
  const communities = makeCommunityRepository();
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
  return { communities, messages };
};

describe("loadActivityStats", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns the activity stats of each community", async () => {
    const { communities, messages } = setup();

    const stats = await loadActivityStats(communities, messages, ["active"]);

    expect(stats.get("active")).toEqual({
      memberCount: 23,
      activeMemberCount: 8,
      messageCount: 142,
      lastMessageAt: LAST_MESSAGE,
    });
  });

  it("reports zeros for a community without member nor message", async () => {
    const { communities, messages } = setup();

    const stats = await loadActivityStats(communities, messages, ["silent", "empty"]);

    expect(stats.get("silent")).toEqual({
      memberCount: 3,
      activeMemberCount: 0,
      messageCount: 0,
      lastMessageAt: null,
    });
    expect(stats.get("empty")?.memberCount).toBe(0);
  });

  it("loads all communities at once, over the last 30 days", async () => {
    const { communities, messages } = setup();

    await loadActivityStats(communities, messages, ["active", "silent"]);

    expect(communities.countMembers).toHaveBeenCalledWith(["active", "silent"]);
    expect(messages.getActivity).toHaveBeenCalledWith(
      ["active", "silent"],
      new Date("2026-11-03T12:00:00Z"),
    );
  });

  it("reports zero activity but real member counts when the activity query fails", async () => {
    const { communities, messages } = setup();
    messages.getActivity.mockRejectedValue(new Error("timeout"));
    vi.spyOn(console, "error").mockImplementation(() => {});

    const stats = await loadActivityStats(communities, messages, ["active"]);

    expect(stats.get("active")).toEqual({
      memberCount: 23,
      activeMemberCount: 0,
      messageCount: 0,
      lastMessageAt: null,
    });
  });

  it("does not query anything without communities", async () => {
    const { communities, messages } = setup();

    expect(await loadActivityStats(communities, messages, [])).toEqual(new Map());
    expect(communities.countMembers).not.toHaveBeenCalled();
    expect(messages.getActivity).not.toHaveBeenCalled();
  });
});
