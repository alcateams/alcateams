import { describe, expect, it } from "vitest";
import {
  CommunityNotFoundError,
  MemberNotFoundError,
  NotCommunityModeratorError,
} from "../../domain/community.errors";
import type { CommunityMemberDetails, CommunityRole } from "../../domain/community.types";
import { makeCommunity, makeCommunityRepository } from "../../testing/test-doubles";
import { GetMemberUseCase } from "./get-member.use-case";

const COMMUNITY_ID = "community-1";
const CALLER_ID = "caller-1";
const TARGET_ID = "member-1";

const targetDetails: CommunityMemberDetails = {
  userId: TARGET_ID,
  email: "member@example.com",
  pseudo: "member",
  role: "MEMBER",
  joinedAt: new Date("2026-01-01T00:00:00Z"),
};

const makeRepo = (options: {
  communityExists?: boolean;
  callerRole?: CommunityRole | null;
  memberExists?: boolean;
}) => {
  const repository = makeCommunityRepository();
  repository.findById.mockResolvedValue(options.communityExists === false ? null : makeCommunity());
  repository.findMemberRole.mockResolvedValue(options.callerRole ?? null);
  repository.findMemberDetails.mockResolvedValue(
    options.memberExists === false ? null : targetDetails,
  );
  return repository;
};

const run = (repository: ReturnType<typeof makeCommunityRepository>) =>
  new GetMemberUseCase(repository).execute({
    communityId: COMMUNITY_ID,
    callerId: CALLER_ID,
    targetUserId: TARGET_ID,
  });

describe("GetMemberUseCase", () => {
  it("rejects when the community does not exist (404)", async () => {
    const repository = makeRepo({ communityExists: false, callerRole: "MODERATOR" });
    await expect(run(repository)).rejects.toBeInstanceOf(CommunityNotFoundError);
  });

  it("rejects a non-moderator caller (403)", async () => {
    const repository = makeRepo({ callerRole: "MEMBER" });
    await expect(run(repository)).rejects.toBeInstanceOf(NotCommunityModeratorError);
  });

  it("rejects when the target is not a member (404)", async () => {
    const repository = makeRepo({ callerRole: "MODERATOR", memberExists: false });
    await expect(run(repository)).rejects.toBeInstanceOf(MemberNotFoundError);
  });

  it("returns the member profile with activity and warning count", async () => {
    const repository = makeRepo({ callerRole: "COMODERATOR" });
    const lastMessageAt = new Date("2026-06-01T12:00:00Z");
    repository.getMemberActivity.mockResolvedValue({ messageCount: 7, lastMessageAt });
    repository.countWarnings.mockResolvedValue(3);

    await expect(run(repository)).resolves.toEqual({
      ...targetDetails,
      messageCount: 7,
      lastMessageAt,
      warningCount: 3,
    });
  });
});
