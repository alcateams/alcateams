import { describe, expect, it } from "vitest";
import {
  makeCommunity,
  makeCommunityRepository,
  makeJoinRequestRepository,
  makeMessageRepository,
} from "../../testing/test-doubles";
import { toCommunityWithRoleResponse } from "../../community.response";
import { ListMyCommunitiesUseCase } from "./list-my-communities.use-case";

describe("ListMyCommunitiesUseCase", () => {
  it("counts pending join requests only where the user moderates", async () => {
    const communities = makeCommunityRepository();
    communities.listForUserWithRole.mockResolvedValue([
      { community: makeCommunity({ id: "moderated" }), myRole: "MODERATOR" },
      { community: makeCommunity({ id: "co-moderated" }), myRole: "COMODERATOR" },
      { community: makeCommunity({ id: "joined" }), myRole: "MEMBER" },
    ]);
    const joinRequests = makeJoinRequestRepository();
    joinRequests.countPending.mockResolvedValue(new Map([["moderated", 2]]));

    const result = await new ListMyCommunitiesUseCase(
      communities,
      joinRequests,
      makeMessageRepository(),
    ).execute("u1");

    expect(joinRequests.countPending).toHaveBeenCalledWith(["moderated", "co-moderated"]);
    expect(result.map((entry) => [entry.community.id, entry.pendingJoinRequestCount])).toEqual([
      ["moderated", 2],
      ["co-moderated", 0],
      ["joined", 0],
    ]);
  });

  it("returns each community with its activity stats", async () => {
    const lastMessageAt = new Date("2026-12-03T09:00:00Z");
    const communities = makeCommunityRepository();
    communities.listForUserWithRole.mockResolvedValue([
      { community: makeCommunity({ id: "active" }), myRole: "MEMBER" },
      { community: makeCommunity({ id: "silent" }), myRole: "MEMBER" },
    ]);
    communities.countMembers.mockResolvedValue(new Map([["active", 23]]));
    const messages = makeMessageRepository();
    messages.getActivity.mockResolvedValue(
      new Map([["active", { messageCount: 142, activeMemberCount: 8, lastMessageAt }]]),
    );

    const [active, silent] = await new ListMyCommunitiesUseCase(
      communities,
      makeJoinRequestRepository(),
      messages,
    ).execute("u1");

    expect(communities.countMembers).toHaveBeenCalledWith(["active", "silent"]);
    expect(active?.stats).toEqual({
      memberCount: 23,
      activeMemberCount: 8,
      messageCount: 142,
      lastMessageAt,
    });
    expect(silent?.stats).toEqual({
      memberCount: 0,
      activeMemberCount: 0,
      messageCount: 0,
      lastMessageAt: null,
    });
  });

  it("marks the channels the user joined", async () => {
    const communities = makeCommunityRepository();
    communities.listForUserWithRole.mockResolvedValue([
      { community: makeCommunity({ id: "a" }), myRole: "MEMBER" },
      { community: makeCommunity({ id: "b" }), myRole: "MEMBER" },
    ]);
    communities.listJoinedSubGroupIdsForUser.mockResolvedValue(["sub-1"]);

    const result = await new ListMyCommunitiesUseCase(
      communities,
      makeJoinRequestRepository(),
      makeMessageRepository(),
    ).execute("u1");

    expect(result[0]?.joinedSubGroupIds).toEqual(["sub-1"]);
    expect(communities.listJoinedSubGroupIdsForUser).toHaveBeenCalledTimes(1);
    expect(communities.listJoinedSubGroupIdsForUser).toHaveBeenCalledWith("u1");
    expect(
      toCommunityWithRoleResponse(result[0]!).subGroups.map((s) => [s.id, s.joined]),
    ).toEqual([
      ["general", false],
      ["sub-1", true],
    ]);
  });
});
