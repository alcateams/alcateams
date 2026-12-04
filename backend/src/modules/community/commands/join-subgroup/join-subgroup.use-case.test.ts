import { describe, expect, it, vi } from "vitest";
import {
  AlreadySubGroupMemberError,
  NotCommunityMemberError,
  SubGroupNotFoundError,
} from "../../domain/community.errors";
import { BubbleMembershipSync } from "../../services/bubble-membership";
import {
  makeAdminSession,
  makeCommunity,
  makeCommunityProvider,
  makeCommunityRepository,
} from "../../testing/test-doubles";
import { JoinSubGroupUseCase } from "./join-subgroup.use-case";

const input = { communityId: "community-1", subGroupId: "sub-1", userId: "u1" };
const makeSync = () => ({ addMembers: vi.fn(async () => {}) });
const makeRepository = () => {
  const repository = makeCommunityRepository();
  repository.findById.mockResolvedValue(makeCommunity());
  return repository;
};

describe("JoinSubGroupUseCase", () => {
  it("adds the membership in DB, then the user to the sub-group bubble", async () => {
    const repository = makeRepository();
    const sync = makeSync();

    const subGroup = await new JoinSubGroupUseCase(repository, sync).execute(input);

    expect(subGroup.id).toBe("sub-1");
    expect(repository.addSubGroupMember).toHaveBeenCalledWith("sub-1", "u1");
    expect(sync.addMembers).toHaveBeenCalledWith(["bubble-sub-1"], ["u1"]);
  });

  it("rejects a user who isn't a community member, writing nothing", async () => {
    const repository = makeRepository();
    repository.findMemberRole.mockResolvedValue(null);
    const sync = makeSync();

    await expect(new JoinSubGroupUseCase(repository, sync).execute(input)).rejects.toThrow(
      NotCommunityMemberError,
    );
    expect(repository.addSubGroupMember).not.toHaveBeenCalled();
    expect(sync.addMembers).not.toHaveBeenCalled();
  });

  it("rejects a sub-group of another community", async () => {
    const repository = makeRepository();
    const sync = makeSync();

    await expect(
      new JoinSubGroupUseCase(repository, sync).execute({ ...input, subGroupId: "other" }),
    ).rejects.toThrow(SubGroupNotFoundError);
    expect(repository.addSubGroupMember).not.toHaveBeenCalled();
  });

  it("doesn't touch Rainbow when already a member", async () => {
    const repository = makeRepository();
    repository.addSubGroupMember.mockRejectedValue(new AlreadySubGroupMemberError());
    const sync = makeSync();

    await expect(new JoinSubGroupUseCase(repository, sync).execute(input)).rejects.toThrow(
      AlreadySubGroupMemberError,
    );
    expect(sync.addMembers).not.toHaveBeenCalled();
  });

  it("keeps the DB membership when Rainbow fails", async () => {
    const repository = makeRepository();
    const provider = makeCommunityProvider();
    provider.addMember.mockRejectedValue(new Error("rainbow down"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const sync = new BubbleMembershipSync(provider, makeAdminSession());

    await expect(new JoinSubGroupUseCase(repository, sync).execute(input)).resolves.toMatchObject({
      id: "sub-1",
    });
    expect(repository.addSubGroupMember).toHaveBeenCalledWith("sub-1", "u1");
  });
});
