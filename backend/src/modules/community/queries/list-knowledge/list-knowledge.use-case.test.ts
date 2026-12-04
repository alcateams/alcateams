import { describe, expect, it } from "vitest";
import { NotCommunityMemberError } from "../../domain/community.errors";
import {
  makeCommunity,
  makeCommunityRepository,
  makeMessage,
  makeMessageRepository,
} from "../../testing/test-doubles";
import { ListKnowledgeUseCase } from "./list-knowledge.use-case";

const input = { communityId: "community-1", userId: "u1" };

const setup = () => {
  const communities = makeCommunityRepository();
  communities.findById.mockResolvedValue(makeCommunity());
  const messages = makeMessageRepository();
  return { communities, messages, useCase: new ListKnowledgeUseCase(communities, messages) };
};

describe("ListKnowledgeUseCase", () => {
  it("lists the pinned messages with their channel, skipping deleted channels", async () => {
    const { messages, useCase } = setup();
    messages.listPinned.mockResolvedValue([
      makeMessage({ id: "m1" }),
      makeMessage({ id: "m2", subGroupId: "gone" }),
    ]);

    const entries = await useCase.execute(input);

    expect(messages.listPinned).toHaveBeenCalledWith("community-1");
    expect(entries.map((entry) => [entry.id, entry.subGroupName])).toEqual([["m1", "Openings"]]);
  });

  it("rejects non-members", async () => {
    const { communities, messages, useCase } = setup();
    communities.findMemberRole.mockResolvedValue(null);

    await expect(useCase.execute(input)).rejects.toThrow(NotCommunityMemberError);
    expect(messages.listPinned).not.toHaveBeenCalled();
  });
});
