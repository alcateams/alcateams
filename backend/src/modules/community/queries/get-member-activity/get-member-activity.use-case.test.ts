import { describe, expect, it } from "vitest";
import {
  CommunityNotFoundError,
  MemberNotFoundError,
  NotCommunityMemberError,
} from "../../domain/community.errors";
import type { CommunityRole } from "../../domain/community.types";
import {
  makeCommunity,
  makeCommunityRepository,
  makeMessageRepository,
} from "../../testing/test-doubles";
import { GetMemberActivityUseCase } from "./get-member-activity.use-case";

const COMMUNITY_ID = "community-1";
const CALLER_ID = "caller-1";
const TARGET_ID = "member-1";

const setup = (roles: Record<string, CommunityRole>, communityExists = true) => {
  const communities = makeCommunityRepository();
  communities.findById.mockResolvedValue(communityExists ? makeCommunity() : null);
  communities.findMemberRole.mockImplementation(
    async (_c: string, userId: string) => roles[userId] ?? null,
  );
  const messages = makeMessageRepository();
  const useCase = new GetMemberActivityUseCase(communities, messages);
  const run = () =>
    useCase.execute({
      communityId: COMMUNITY_ID,
      callerId: CALLER_ID,
      targetUserId: TARGET_ID,
      period: "12m",
    });
  return { messages, run };
};

describe("GetMemberActivityUseCase", () => {
  it("rejects when the community does not exist (404)", async () => {
    const { run } = setup({ [CALLER_ID]: "MEMBER" }, false);
    await expect(run()).rejects.toBeInstanceOf(CommunityNotFoundError);
  });

  it("rejects a caller who is not a member (403)", async () => {
    const { run } = setup({ [TARGET_ID]: "MEMBER" });
    await expect(run()).rejects.toBeInstanceOf(NotCommunityMemberError);
  });

  it("rejects when the target is not a member (404)", async () => {
    const { run } = setup({ [CALLER_ID]: "MEMBER" });
    await expect(run()).rejects.toBeInstanceOf(MemberNotFoundError);
  });

  it("counts only the target's messages and fills empty months with zero", async () => {
    const { messages, run } = setup({ [CALLER_ID]: "MEMBER", [TARGET_ID]: "MEMBER" });
    messages.countByPeriod.mockImplementation(async (_communityId, query) => {
      // The last bucket is the current month: give it 3 messages, nothing elsewhere.
      const thisMonth = new Intl.DateTimeFormat("en-CA", {
        timeZone: query.timeZone,
        year: "numeric",
        month: "2-digit",
      })
        .format(new Date())
        .slice(0, 7);
      return new Map([[thisMonth, 3]]);
    });

    const history = await run();

    expect(messages.countByPeriod).toHaveBeenCalledWith(
      COMMUNITY_ID,
      expect.objectContaining({ granularity: "month", authorId: TARGET_ID }),
    );
    expect(history.period).toBe("12m");
    expect(history.points).toHaveLength(12);
    expect(history.points.at(-1)?.count).toBe(3);
    expect(history.points.slice(0, -1).every((point) => point.count === 0)).toBe(true);
    expect(history.total).toBe(3);
  });
});
