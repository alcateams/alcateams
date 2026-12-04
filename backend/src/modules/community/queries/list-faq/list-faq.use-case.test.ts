import { describe, expect, it } from "vitest";
import { NotCommunityMemberError } from "../../domain/community.errors";
import {
  makeCommunity,
  makeCommunityRepository,
  makeFaqEntry,
  makeFaqRepository,
} from "../../testing/test-doubles";
import { ListFaqUseCase } from "./list-faq.use-case";

const input = { communityId: "community-1", userId: "u1" };

describe("ListFaqUseCase", () => {
  it("lists the FAQ to any member", async () => {
    const communities = makeCommunityRepository();
    communities.findById.mockResolvedValue(makeCommunity());
    const faq = makeFaqRepository();
    faq.list.mockResolvedValue([makeFaqEntry()]);

    const entries = await new ListFaqUseCase(communities, faq).execute(input);

    expect(faq.list).toHaveBeenCalledWith("community-1");
    expect(entries).toHaveLength(1);
  });

  it("rejects non-members", async () => {
    const communities = makeCommunityRepository();
    communities.findById.mockResolvedValue(makeCommunity());
    communities.findMemberRole.mockResolvedValue(null);
    const faq = makeFaqRepository();

    await expect(new ListFaqUseCase(communities, faq).execute(input)).rejects.toThrow(
      NotCommunityMemberError,
    );
    expect(faq.list).not.toHaveBeenCalled();
  });
});
