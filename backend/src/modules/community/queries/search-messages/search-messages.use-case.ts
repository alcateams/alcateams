import type { Community } from "../../domain/community.entity";
import { SubGroupNotFoundError } from "../../domain/community.errors";
import type { CommunityRepositoryPort } from "../../database/community.repository.port";
import { MessageSearchUnavailableError } from "../../provider/message-search.errors";
import type { FaqSearchHit, FaqSearchPort } from "../../provider/faq-search.port";
import type {
  MessageSearchHit,
  MessageSearchPort,
  MessageSearchSort,
} from "../../provider/message-search.port";
import { loadCommunityForMember } from "../../services/community-access";

const FAQ_RESULTS = 3;

interface SearchMessagesInput {
  userId: string;
  q: string;
  communityId?: string;
  subGroupId?: string;
  sort: MessageSearchSort;
  limit: number;
  offset: number;
}

export interface MessageSearchResultItem extends MessageSearchHit {
  communityName: string;
  subGroupName: string;
}

export interface FaqSearchResultItem extends FaqSearchHit {
  communityName: string;
}

export interface MessageSearchPage {
  /** Best FAQ matches, only on the first page of an unfiltered-by-channel search. */
  faq: FaqSearchResultItem[];
  results: MessageSearchResultItem[];
  total: number;
  /** Offset of the next page, or `null` on the last one. */
  nextOffset: number | null;
}

export class SearchMessagesUseCase {
  constructor(
    private readonly communityRepository: CommunityRepositoryPort,
    private readonly messageSearch: MessageSearchPort,
    private readonly faqSearch: FaqSearchPort,
  ) {}

  /**
   * Searches the messages of the communities the user belongs to, optionally narrowed to one
   * community or channel. Membership is checked against the database on every search, so leaving
   * a community immediately hides its messages.
   */
  async execute(input: SearchMessagesInput): Promise<MessageSearchPage> {
    const communities = await this.loadScope(input);

    const communityIds = communities.map((community) => community.id);
    const [{ hits, total }, faqHits] = await Promise.all([
      this.messageSearch.search({
        query: input.q,
        communityIds,
        subGroupId: input.subGroupId,
        sort: input.sort,
        limit: input.limit,
        offset: input.offset,
      }),
      this.searchFaq(input, communityIds),
    ]);

    const byId = new Map(communities.map((community) => [community.id, community]));
    const results = hits.flatMap((hit): MessageSearchResultItem[] => {
      const community = byId.get(hit.communityId);
      const subGroup = community?.findSubGroup(hit.subGroupId);
      // The index can lag behind the database (e.g. a deleted channel): skip what's gone.
      if (!community || !subGroup) return [];
      return [{ ...hit, communityName: community.name, subGroupName: subGroup.name }];
    });

    const nextOffset = input.offset + hits.length;
    const faq = faqHits.flatMap((hit): FaqSearchResultItem[] => {
      const community = byId.get(hit.communityId);
      return community ? [{ ...hit, communityName: community.name }] : [];
    });

    return {
      faq,
      results,
      total,
      nextOffset: hits.length === input.limit && nextOffset < total ? nextOffset : null,
    };
  }

  /**
   * The FAQ belongs to a community, not a channel: it only shows up on an unfiltered first page.
   * It always comes first and ignores `sort`; `total` counts messages only.
   */
  private async searchFaq(input: SearchMessagesInput, communityIds: string[]) {
    if (input.offset > 0 || input.subGroupId) return [];
    try {
      return await this.faqSearch.search({ query: input.q, communityIds, limit: FAQ_RESULTS });
    } catch (error) {
      // The messages are still worth showing. An engine outage was already logged by the adapter.
      if (!(error instanceof MessageSearchUnavailableError)) {
        console.error("[search-messages] recherche dans la FAQ impossible :", error);
      }
      return [];
    }
  }

  private async loadScope(input: SearchMessagesInput): Promise<Community[]> {
    if (!input.communityId) return this.communityRepository.listForUser(input.userId);

    const { community } = await loadCommunityForMember(
      this.communityRepository,
      input.communityId,
      input.userId,
    );
    if (input.subGroupId && !community.findSubGroup(input.subGroupId)) {
      throw new SubGroupNotFoundError();
    }
    return [community];
  }
}
