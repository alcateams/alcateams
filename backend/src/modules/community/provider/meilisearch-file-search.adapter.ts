import { MessagesIndexSetup } from "./meilisearch-message-indexer.adapter";
import type { MessageDocument } from "./meilisearch-message-indexer.adapter";
import { MESSAGES_INDEX, type MeilisearchConfig, meilisearchRequest } from "./meilisearch-http";
import {
  HIGHLIGHT_END,
  HIGHLIGHT_START,
  quote,
  toSnippet,
} from "./meilisearch-message-search.adapter";
import type {
  FileSearchHit,
  FileSearchPort,
  FileSearchQuery,
  FileSearchResult,
} from "./file-search.port";
import { MessageSearchUnavailableError } from "./message-search.errors";

interface SearchResponse {
  hits: (MessageDocument & { _formatted?: { attachmentName?: string } })[];
  estimatedTotalHits?: number;
}

export class MeilisearchFileSearch implements FileSearchPort {
  private readonly setup: MessagesIndexSetup;

  constructor(private readonly config: MeilisearchConfig) {
    this.setup = new MessagesIndexSetup(config);
  }

  async search(query: FileSearchQuery): Promise<FileSearchResult> {
    const filter = [
      "hasAttachment = true",
      `subGroupId IN [${query.subGroupIds.map(quote).join(", ")}]`,
    ];
    if (query.category) filter.push(`attachmentCategory = ${quote(query.category)}`);

    const response = await this.request({
      q: query.query,
      attributesToSearchOn: ["attachmentName", "text"],
      filter,
      ...(query.sort === "recent" && { sort: ["createdAt:desc"] }),
      limit: query.limit,
      offset: query.offset,
      attributesToHighlight: ["attachmentName"],
      highlightPreTag: HIGHLIGHT_START,
      highlightPostTag: HIGHLIGHT_END,
    });

    return {
      // The filter guarantees an attachment; skip a document that lacks one anyway.
      hits: response.hits.flatMap((hit): FileSearchHit[] =>
        hit.attachmentName == null
          ? []
          : [
              {
                id: hit.id,
                communityId: hit.communityId,
                subGroupId: hit.subGroupId,
                authorId: hit.authorId,
                authorPseudo: hit.authorPseudo,
                createdAt: new Date(hit.createdAt),
                attachment: {
                  name: toSnippet(hit._formatted?.attachmentName ?? hit.attachmentName),
                  mimeType: hit.attachmentMimeType!,
                  size: hit.attachmentSize!,
                  category: hit.attachmentCategory!,
                },
              },
            ],
      ),
      total: response.estimatedTotalHits ?? response.hits.length,
    };
  }

  /** Engine failures (down, timeout, rejected key) all mean the same to the searcher. */
  private async request(body: Record<string, unknown>): Promise<SearchResponse> {
    try {
      await this.setup.ensure();
      return await meilisearchRequest<SearchResponse>(
        this.config,
        "recherche",
        "POST",
        `/indexes/${MESSAGES_INDEX}/search`,
        body,
      );
    } catch (error) {
      console.error("[search] recherche de fichiers Meilisearch impossible :", error);
      throw new MessageSearchUnavailableError();
    }
  }
}
