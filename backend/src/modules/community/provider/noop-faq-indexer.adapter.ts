import type { FaqIndexerPort } from "./faq-indexer.port";

/** Used when Meilisearch is not configured: FAQ entries are stored but not searchable. */
export class NoopFaqIndexer implements FaqIndexerPort {
  async index(): Promise<void> {}
  async remove(): Promise<void> {}
}
