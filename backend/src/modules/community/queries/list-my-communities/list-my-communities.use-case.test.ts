import { describe, expect, it } from "vitest";
import {
  makeCommunity,
  makeCommunityRepository,
  makeJoinRequestRepository,
} from "../../testing/test-doubles";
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

    const result = await new ListMyCommunitiesUseCase(communities, joinRequests).execute("u1");

    expect(joinRequests.countPending).toHaveBeenCalledWith(["moderated", "co-moderated"]);
    expect(result.map((entry) => [entry.community.id, entry.pendingJoinRequestCount])).toEqual([
      ["moderated", 2],
      ["co-moderated", 0],
      ["joined", 0],
    ]);
  });
});
