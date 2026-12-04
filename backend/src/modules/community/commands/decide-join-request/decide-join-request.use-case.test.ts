import { describe, expect, it, vi } from "vitest";
import {
  CommunityNotFoundError,
  JoinRequestNotFoundError,
  NotCommunityModeratorError,
} from "../../domain/community.errors";
import {
  makeCommunity,
  makeCommunityRepository,
  makeJoinRequestRepository,
} from "../../testing/test-doubles";
import { DecideJoinRequestUseCase } from "./decide-join-request.use-case";

const input = { communityId: "community-1", callerId: "mod", requesterId: "u1" };

const setup = () => {
  const communities = makeCommunityRepository();
  communities.findById.mockResolvedValue(makeCommunity({ isPrivate: true }));
  communities.findMemberRole.mockResolvedValue("MODERATOR");
  const joinRequests = makeJoinRequestRepository();
  const sync = { addMembers: vi.fn(async () => {}) };
  return {
    communities,
    joinRequests,
    sync,
    useCase: new DecideJoinRequestUseCase(communities, joinRequests, sync),
  };
};

describe("DecideJoinRequestUseCase", () => {
  it("accepts the request, then adds the new member to every channel's bubble", async () => {
    const { joinRequests, sync, useCase } = setup();

    await useCase.execute({ ...input, decision: "ACCEPTED" });

    expect(joinRequests.decideAndNotify).toHaveBeenCalledWith("community-1", "u1", "ACCEPTED");
    expect(sync.addMembers).toHaveBeenCalledWith(["bubble-general", "bubble-sub-1"], ["u1"]);
  });

  it("rejects the request without touching the bubbles", async () => {
    const { joinRequests, sync, useCase } = setup();

    await useCase.execute({ ...input, decision: "REJECTED" });

    expect(joinRequests.decideAndNotify).toHaveBeenCalledWith("community-1", "u1", "REJECTED");
    expect(sync.addMembers).not.toHaveBeenCalled();
  });

  it("lets a co-moderator decide too", async () => {
    const { communities, joinRequests, useCase } = setup();
    communities.findMemberRole.mockResolvedValue("COMODERATOR");

    await useCase.execute({ ...input, decision: "ACCEPTED" });

    expect(joinRequests.decideAndNotify).toHaveBeenCalled();
  });

  it.each(["MEMBER", null] as const)("forbids a caller whose role is %s", async (role) => {
    const { communities, joinRequests, useCase } = setup();
    communities.findMemberRole.mockResolvedValue(role);

    await expect(useCase.execute({ ...input, decision: "ACCEPTED" })).rejects.toThrow(
      NotCommunityModeratorError,
    );
    expect(joinRequests.decideAndNotify).not.toHaveBeenCalled();
  });

  it("rejects an unknown community", async () => {
    const { communities, useCase } = setup();
    communities.findById.mockResolvedValue(null);

    await expect(useCase.execute({ ...input, decision: "ACCEPTED" })).rejects.toThrow(
      CommunityNotFoundError,
    );
  });

  it("doesn't touch the bubbles when no request is pending", async () => {
    const { joinRequests, sync, useCase } = setup();
    joinRequests.decideAndNotify.mockRejectedValue(new JoinRequestNotFoundError());

    await expect(useCase.execute({ ...input, decision: "ACCEPTED" })).rejects.toThrow(
      JoinRequestNotFoundError,
    );
    expect(sync.addMembers).not.toHaveBeenCalled();
  });
});
