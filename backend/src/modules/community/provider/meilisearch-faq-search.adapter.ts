import type { FaqSearchHit, FaqSearchPort, FaqSearchQuery } from "./faq-search.port";
import { FaqIndexSetup, type FaqDocument } from "./meilisearch-faq-indexer.adapter";
import { FAQ_INDEX, type MeilisearchConfig, meilisearchRequest } from "./meilisearch-http";
import {
  HIGHLIGHT_END,
  HIGHLIGHT_START,
  SNIPPET_WORDS,
  toSnippet,
} from "./meilisearch-message-search.adapter";
import { MessageSearchUnavailableError } from "./message-search.errors";

interface SearchResponse {
  hits: (FaqDocument & { _formatted?: { question?: string; answer?: string } })[];
}

export class MeilisearchFaqSearch implements FaqSearchPort {
  private readonly setup: FaqIndexSetup;

  constructor(private readonly config: MeilisearchConfig) {
    this.setup = new FaqIndexSetup(config);
  }

  async search(query: FaqSearchQuery): Promise<FaqSearchHit[]> {
    if (query.communityIds.length === 0) return [];

    const response = await this.request({
      q: query.query,
      filter: [`communityId IN [${query.communityIds.map((id) => JSON.stringify(id)).join(", ")}]`],
      limit: query.limit,
      attributesToCrop: ["answer"],
      cropLength: SNIPPET_WORDS,
      attributesToHighlight: ["question", "answer"],
      highlightPreTag: HIGHLIGHT_START,
      highlightPostTag: HIGHLIGHT_END,
    });

    return response.hits.map((hit) => ({
      id: hit.id,
      communityId: hit.communityId,
      question: toSnippet(hit._formatted?.question ?? hit.question),
      answer: toSnippet(hit._formatted?.answer ?? hit.answer),
    }));
  }

  /** Engine failures (down, timeout, rejected key) all mean the same to the searcher. */
  private async request(body: Record<string, unknown>): Promise<SearchResponse> {
    try {
      await this.setup.ensure();
      return await meilisearchRequest<SearchResponse>(
        this.config,
        "recherche dans la FAQ",
        "POST",
        `/indexes/${FAQ_INDEX}/search`,
        body,
      );
    } catch (error) {
      console.error("[search] recherche Meilisearch (FAQ) impossible :", error);
      throw new MessageSearchUnavailableError();
    }
  }
}
