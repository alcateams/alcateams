import { describe, expect, it } from "vitest";
import { NotCommunityModeratorError } from "../../domain/community.errors";
import type { JoinRequestDetails } from "../../domain/join-request.types";
import {
  makeCommunity,
  makeCommunityRepository,
  makeJoinRequestRepository,
} from "../../testing/test-doubles";
import { ListJoinRequestsUseCase } from "./list-join-requests.use-case";

const pending: JoinRequestDetails[] = [
  { userId: "u1", email: "u1@test.local", pseudo: "u1", requestedAt: new Date("2026-12-01") },
];

const setup = () => {
  const communities = makeCommunityRepository();
  communities.findById.mockResolvedValue(makeCommunity({ isPrivate: true }));
  const joinRequests = makeJoinRequestRepository();
  joinRequests.listPending.mockResolvedValue(pending);
  return {
    communities,
    joinRequests,
    useCase: new ListJoinRequestsUseCase(communities, joinRequests),
  };
};

describe("ListJoinRequestsUseCase", () => {
  it.each(["MODERATOR", "COMODERATOR"] as const)("lists pending requests to a %s", async (role) => {
    const { communities, joinRequests, useCase } = setup();
    communities.findMemberRole.mockResolvedValue(role);

    expect(await useCase.execute({ communityId: "community-1", callerId: "mod" })).toBe(pending);
    expect(joinRequests.listPending).toHaveBeenCalledWith("community-1");
  });

  it("hides them from a plain member", async () => {
    const { communities, joinRequests, useCase } = setup();
    communities.findMemberRole.mockResolvedValue("MEMBER");

    await expect(useCase.execute({ communityId: "community-1", callerId: "u2" })).rejects.toThrow(
      NotCommunityModeratorError,
    );
    expect(joinRequests.listPending).not.toHaveBeenCalled();
  });
});
