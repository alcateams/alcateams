import { describe, expect, it } from "vitest";
import {
  CannotWarnSelfError,
  CommunityNotFoundError,
  MemberNotFoundError,
  NotCommunityModeratorError,
} from "../../domain/community.errors";
import type { CommunityRole } from "../../domain/community.types";
import { makeCommunity, makeCommunityRepository } from "../../testing/test-doubles";
import { WarnMemberUseCase } from "./warn-member.use-case";

const COMMUNITY_ID = "community-1";
const MODERATOR_ID = "mod-1";
const TARGET_ID = "member-1";

/** Repository double whose `findMemberRole` resolves per-user from the given role map. */
const makeRepo = (roles: Record<string, CommunityRole>, communityExists = true) => {
  const repository = makeCommunityRepository();
  repository.findById.mockResolvedValue(communityExists ? makeCommunity() : null);
  repository.findMemberRole.mockImplementation(
    async (_c: string, userId: string) => roles[userId] ?? null,
  );
  return repository;
};

const run = (repository: ReturnType<typeof makeCommunityRepository>, targetId = TARGET_ID) =>
  new WarnMemberUseCase(repository).execute({
    communityId: COMMUNITY_ID,
    callerId: MODERATOR_ID,
    targetUserId: targetId,
  });

describe("WarnMemberUseCase", () => {
  it("rejects when the community does not exist (404)", async () => {
    const repository = makeRepo({ [MODERATOR_ID]: "MODERATOR" }, false);
    await expect(run(repository)).rejects.toBeInstanceOf(CommunityNotFoundError);
  });

  it("rejects a caller who is not a moderator (403)", async () => {
    const repository = makeRepo({ [MODERATOR_ID]: "MEMBER", [TARGET_ID]: "MEMBER" });
    await expect(run(repository)).rejects.toBeInstanceOf(NotCommunityModeratorError);
  });

  it("rejects warning oneself (403)", async () => {
    const repository = makeRepo({ [MODERATOR_ID]: "MODERATOR" });
    await expect(run(repository, MODERATOR_ID)).rejects.toBeInstanceOf(CannotWarnSelfError);
  });

  it("rejects when the target is not a member (404)", async () => {
    const repository = makeRepo({ [MODERATOR_ID]: "MODERATOR" });
    await expect(run(repository)).rejects.toBeInstanceOf(MemberNotFoundError);
  });

  it("lets a co-moderator warn a member and records it + the notification", async () => {
    const repository = makeRepo({ [MODERATOR_ID]: "COMODERATOR", [TARGET_ID]: "MEMBER" });
    repository.countWarnings.mockResolvedValue(2);
    await expect(run(repository)).resolves.toEqual({ userId: TARGET_ID, warningCount: 2 });
    expect(repository.warnMember).toHaveBeenCalledWith(COMMUNITY_ID, TARGET_ID, MODERATOR_ID);
  });
});
