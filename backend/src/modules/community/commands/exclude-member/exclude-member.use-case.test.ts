import { describe, expect, it, vi } from "vitest";
import {
  CannotExcludeModeratorError,
  CannotExcludeSelfError,
  CommunityNotFoundError,
  MemberNotFoundError,
  NotCommunityModeratorError,
} from "../../domain/community.errors";
import type { CommunityRole } from "../../domain/community.types";
import { makeCommunity, makeCommunityRepository } from "../../testing/test-doubles";
import { ExcludeMemberUseCase } from "./exclude-member.use-case";

const COMMUNITY_ID = "community-1";
const MODERATOR_ID = "mod-1";
const TARGET_ID = "member-1";

const makeBubble = () => ({ removeMembers: vi.fn(async () => {}) });

const makeRepo = (roles: Record<string, CommunityRole>, communityExists = true) => {
  const repository = makeCommunityRepository();
  repository.findById.mockResolvedValue(communityExists ? makeCommunity() : null);
  repository.findMemberRole.mockImplementation(
    async (_c: string, userId: string) => roles[userId] ?? null,
  );
  return repository;
};

const run = (
  repository: ReturnType<typeof makeCommunityRepository>,
  bubble: ReturnType<typeof makeBubble>,
  targetId = TARGET_ID,
) =>
  new ExcludeMemberUseCase(repository, bubble).execute({
    communityId: COMMUNITY_ID,
    callerId: MODERATOR_ID,
    targetUserId: targetId,
  });

describe("ExcludeMemberUseCase", () => {
  it("rejects when the community does not exist (404)", async () => {
    const repository = makeRepo({ [MODERATOR_ID]: "MODERATOR" }, false);
    await expect(run(repository, makeBubble())).rejects.toBeInstanceOf(CommunityNotFoundError);
  });

  it("rejects a caller who is not a moderator (403)", async () => {
    const repository = makeRepo({ [MODERATOR_ID]: "MEMBER", [TARGET_ID]: "MEMBER" });
    await expect(run(repository, makeBubble())).rejects.toBeInstanceOf(NotCommunityModeratorError);
  });

  it("rejects excluding oneself (403)", async () => {
    const repository = makeRepo({ [MODERATOR_ID]: "MODERATOR" });
    await expect(run(repository, makeBubble(), MODERATOR_ID)).rejects.toBeInstanceOf(
      CannotExcludeSelfError,
    );
  });

  it("rejects when the target is not a member (404)", async () => {
    const repository = makeRepo({ [MODERATOR_ID]: "MODERATOR" });
    await expect(run(repository, makeBubble())).rejects.toBeInstanceOf(MemberNotFoundError);
  });

  it("rejects excluding a moderator (403)", async () => {
    const repository = makeRepo({ [MODERATOR_ID]: "MODERATOR", [TARGET_ID]: "MODERATOR" });
    await expect(run(repository, makeBubble())).rejects.toBeInstanceOf(CannotExcludeModeratorError);
  });

  it("excludes a member: removes + notifies + leaves the Rainbow bubbles", async () => {
    const repository = makeRepo({ [MODERATOR_ID]: "COMODERATOR", [TARGET_ID]: "MEMBER" });
    const bubble = makeBubble();
    await expect(run(repository, bubble)).resolves.toBeUndefined();
    expect(repository.excludeMemberAndNotify).toHaveBeenCalledWith(COMMUNITY_ID, TARGET_ID);
    expect(bubble.removeMembers).toHaveBeenCalledWith(expect.any(Array), [TARGET_ID]);
  });
});
