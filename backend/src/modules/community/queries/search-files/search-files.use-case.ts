import type { CommunityRepositoryPort } from "../../database/community.repository.port";
import type { AttachmentCategory } from "../../domain/attachment-category";
import type { FileSearchHit, FileSearchPort } from "../../provider/file-search.port";
import type { MessageSearchSort } from "../../provider/message-search.port";
import { loadSearchScope } from "../../services/search-scope";

interface SearchFilesInput {
  userId: string;
  q: string;
  communityId?: string;
  subGroupId?: string;
  type?: AttachmentCategory;
  sort: MessageSearchSort;
  limit: number;
  offset: number;
}

export interface FileSearchResultItem extends FileSearchHit {
  communityName: string;
  subGroupName: string;
}

export interface FileSearchPage {
  results: FileSearchResultItem[];
  total: number;
  /** Offset of the next page, or `null` on the last one. */
  nextOffset: number | null;
}

export class SearchFilesUseCase {
  constructor(
    private readonly communityRepository: CommunityRepositoryPort,
    private readonly fileSearch: FileSearchPort,
  ) {}

  /**
   * Searches the files attached to messages of the channels the user joined, optionally narrowed
   * to one community or channel. Scope is read from the database on every search, so leaving a
   * channel immediately hides its files.
   */
  async execute(input: SearchFilesInput): Promise<FileSearchPage> {
    const [communities, joined] = await Promise.all([
      loadSearchScope(this.communityRepository, input),
      this.communityRepository.listJoinedSubGroupIdsForUser(input.userId),
    ]);

    const inScope = new Set(
      communities.flatMap((community) => community.subGroups.map((subGroup) => subGroup.id)),
    );
    const subGroupIds = joined.filter(
      (id) => inScope.has(id) && (!input.subGroupId || id === input.subGroupId),
    );
    if (subGroupIds.length === 0) return { results: [], total: 0, nextOffset: null };

    const { hits, total } = await this.fileSearch.search({
      query: input.q,
      subGroupIds,
      category: input.type,
      // Without a query there is no relevance to rank by.
      sort: input.q ? input.sort : "recent",
      limit: input.limit,
      offset: input.offset,
    });

    const byId = new Map(communities.map((community) => [community.id, community]));
    const results = hits.flatMap((hit): FileSearchResultItem[] => {
      const community = byId.get(hit.communityId);
      const subGroup = community?.findSubGroup(hit.subGroupId);
      // The index can lag behind the database (e.g. a deleted channel): skip what's gone.
      if (!community || !subGroup) return [];
      return [{ ...hit, communityName: community.name, subGroupName: subGroup.name }];
    });

    const nextOffset = input.offset + hits.length;
    return {
      results,
      total,
      nextOffset: hits.length === input.limit && nextOffset < total ? nextOffset : null,
    };
  }
}
