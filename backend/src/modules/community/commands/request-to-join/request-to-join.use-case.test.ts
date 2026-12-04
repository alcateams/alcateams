import { describe, expect, it } from "vitest";
import {
  AlreadyMemberError,
  CommunityNotFoundError,
  JoinRequestAlreadyPendingError,
  PublicCommunityError,
} from "../../domain/community.errors";
import {
  makeCommunity,
  makeCommunityRepository,
  makeJoinRequestRepository,
} from "../../testing/test-doubles";
import { RequestToJoinUseCase } from "./request-to-join.use-case";

const input = { communityId: "community-1", userId: "u1" };

const setup = ({ isPrivate = true } = {}) => {
  const communities = makeCommunityRepository();
  communities.findById.mockResolvedValue(makeCommunity({ isPrivate }));
  communities.findMemberRole.mockResolvedValue(null);
  const joinRequests = makeJoinRequestRepository();
  return {
    communities,
    joinRequests,
    useCase: new RequestToJoinUseCase(communities, joinRequests),
  };
};

describe("RequestToJoinUseCase", () => {
  it("opens a request on a private community, notifying its moderators", async () => {
    const { joinRequests, useCase } = setup();

    await useCase.execute(input);

    expect(joinRequests.createAndNotifyModerators).toHaveBeenCalledWith("community-1", "u1");
  });

  it("rejects an unknown community", async () => {
    const { communities, joinRequests, useCase } = setup();
    communities.findById.mockResolvedValue(null);

    await expect(useCase.execute(input)).rejects.toThrow(CommunityNotFoundError);
    expect(joinRequests.createAndNotifyModerators).not.toHaveBeenCalled();
  });

  it("rejects a user who is already a member", async () => {
    const { communities, joinRequests, useCase } = setup();
    communities.findMemberRole.mockResolvedValue("MEMBER");

    await expect(useCase.execute(input)).rejects.toThrow(AlreadyMemberError);
    expect(joinRequests.createAndNotifyModerators).not.toHaveBeenCalled();
  });

  it("rejects a public community, which is joined directly", async () => {
    const { joinRequests, useCase } = setup({ isPrivate: false });

    await expect(useCase.execute(input)).rejects.toThrow(PublicCommunityError);
    expect(joinRequests.createAndNotifyModerators).not.toHaveBeenCalled();
  });

  it("surfaces a request that is already pending", async () => {
    const { joinRequests, useCase } = setup();
    joinRequests.createAndNotifyModerators.mockRejectedValue(new JoinRequestAlreadyPendingError());

    await expect(useCase.execute(input)).rejects.toThrow(JoinRequestAlreadyPendingError);
  });
});
