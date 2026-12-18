import type { Community } from "../domain/community.entity";
import { SubGroupNotFoundError } from "../domain/community.errors";
import type { CommunityRepositoryPort } from "../database/community.repository.port";
import { loadCommunityForMember } from "./community-access";

interface SearchScopeInput {
  userId: string;
  communityId?: string;
  subGroupId?: string;
}

/**
 * The communities a search covers: all of the user's, or the one named by `communityId` (which
 * the user must belong to). Membership is read from the database on every call.
 */
export async function loadSearchScope(
  communityRepository: CommunityRepositoryPort,
  input: SearchScopeInput,
): Promise<Community[]> {
  if (!input.communityId) return communityRepository.listForUser(input.userId);

  const { community } = await loadCommunityForMember(
    communityRepository,
    input.communityId,
    input.userId,
  );
  if (input.subGroupId && !community.findSubGroup(input.subGroupId)) {
    throw new SubGroupNotFoundError();
  }
  return [community];
}
