import { describe, expect, it } from "vitest";
import { CommunityNotFoundError, NotCommunityModeratorError } from "../../domain/community.errors";
import { makeCommunity, makeCommunityRepository } from "../../testing/test-doubles";
import { ChangeCommunityVisibilityUseCase } from "./change-community-visibility.use-case";

const input = { communityId: "community-1", callerId: "u1", isPrivate: true };

const makeRepository = () => {
  const repository = makeCommunityRepository();
  repository.findById.mockResolvedValue(makeCommunity());
  return repository;
};

describe("ChangeCommunityVisibilityUseCase", () => {
  it("lets the moderator change the visibility", async () => {
    const repository = makeRepository();
    repository.findMemberRole.mockResolvedValue("MODERATOR");

    const result = await new ChangeCommunityVisibilityUseCase(repository).execute(input);

    expect(result).toEqual({ isPrivate: true });
    expect(repository.updateVisibility).toHaveBeenCalledWith("community-1", true);
  });

  it.each(["COMODERATOR", "MEMBER", null] as const)("rejects a %s caller", async (role) => {
    const repository = makeRepository();
    repository.findMemberRole.mockResolvedValue(role);

    await expect(new ChangeCommunityVisibilityUseCase(repository).execute(input)).rejects.toThrow(
      NotCommunityModeratorError,
    );
    expect(repository.updateVisibility).not.toHaveBeenCalled();
  });

  it("rejects an unknown community", async () => {
    const repository = makeCommunityRepository();

    await expect(new ChangeCommunityVisibilityUseCase(repository).execute(input)).rejects.toThrow(
      CommunityNotFoundError,
    );
    expect(repository.updateVisibility).not.toHaveBeenCalled();
  });
});
