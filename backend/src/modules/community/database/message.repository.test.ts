import { beforeEach, describe, expect, it, vi } from "vitest";

const queryRaw = vi.hoisted(() => vi.fn());
vi.mock("../../../lib/database", () => ({ database: { $queryRaw: queryRaw } }));

import { MessageRepository } from "./message.repository";

const SINCE = new Date("2026-11-03T12:00:00Z");

describe("MessageRepository.getActivity", () => {
  beforeEach(() => {
    queryRaw.mockReset();
  });

  it("converts Postgres bigint counts into numbers, keyed by community", async () => {
    const lastMessageAt = new Date("2026-12-03T09:00:00Z");
    queryRaw.mockResolvedValue([
      { communityId: "c1", messageCount: 142n, activeMemberCount: 8n, lastMessageAt },
    ]);

    const activity = await new MessageRepository().getActivity(["c1", "c2"], SINCE);

    expect(activity.get("c1")).toEqual({ messageCount: 142, activeMemberCount: 8, lastMessageAt });
    expect(activity.has("c2")).toBe(false);
  });

  it("binds the date and the ids as query parameters", async () => {
    queryRaw.mockResolvedValue([]);

    await new MessageRepository().getActivity(["c1", "c2"], SINCE);

    // A tagged template call receives the SQL fragments first, then the bound values.
    const [, ...values] = queryRaw.mock.calls[0] ?? [];
    expect(values).toContain(SINCE);
    expect(JSON.stringify(values)).toContain('"c1"');
    expect(JSON.stringify(values)).toContain('"c2"');
  });

  it("does not query the database for no community", async () => {
    const activity = await new MessageRepository().getActivity([], SINCE);

    expect(activity.size).toBe(0);
    expect(queryRaw).not.toHaveBeenCalled();
  });
});
