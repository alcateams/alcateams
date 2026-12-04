import type { FaqIndexerPort, IndexedFaqEntry } from "./faq-indexer.port";
import {
  FAQ_INDEX,
  type MeilisearchConfig,
  meilisearchRequest,
} from "./meilisearch-http";

const INDEX_SETTINGS = {
  searchableAttributes: ["question", "answer"],
  filterableAttributes: ["communityId"],
};

/** What Meilisearch stores for a FAQ entry. */
export interface FaqDocument {
  id: string;
  communityId: string;
  question: string;
  answer: string;
  /** Unix timestamp in milliseconds. */
  updatedAt: number;
}

export function toFaqDocument(entry: IndexedFaqEntry): FaqDocument {
  return {
    id: entry.id,
    communityId: entry.communityId,
    question: entry.question,
    answer: entry.answer,
    updatedAt: entry.updatedAt.getTime(),
  };
}

/** Indexes FAQ entries in Meilisearch. Like messages, writes are asynchronous tasks there. */
export class MeilisearchFaqIndexer implements FaqIndexerPort {
  private readonly setup: FaqIndexSetup;
  /** Writes are sent one after the other, so a delete can't overtake the add it follows. */
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private readonly config: MeilisearchConfig) {
    this.setup = new FaqIndexSetup(config);
  }

  async index(entries: IndexedFaqEntry[]): Promise<void> {
    if (entries.length === 0) return;
    await this.enqueue(
      "ajout des entrées de FAQ",
      "POST",
      `/indexes/${FAQ_INDEX}/documents?primaryKey=id`,
      entries.map(toFaqDocument),
    );
  }

  async remove(entryId: string): Promise<void> {
    await this.enqueue(
      "suppression d'une entrée de FAQ",
      "DELETE",
      `/indexes/${FAQ_INDEX}/documents/${encodeURIComponent(entryId)}`,
    );
  }

  /** Empties the index, so a full reindex also drops entries deleted since. */
  async clear(): Promise<void> {
    await this.enqueue(
      "vidage de l'index de FAQ",
      "DELETE",
      `/indexes/${FAQ_INDEX}/documents`,
    );
  }

  private enqueue(
    step: string,
    method: string,
    path: string,
    body?: unknown,
  ): Promise<void> {
    const run = async () => {
      await this.setup.ensure();
      await meilisearchRequest(this.config, step, method, path, body);
    };
    // A failed write must not block the ones behind it.
    const result = this.queue.then(run, run);
    this.queue = result.catch(() => undefined);
    return result;
  }
}

/** Creates the index if needed and applies its settings, once per instance. */
export class FaqIndexSetup {
  private applied: Promise<void> | null = null;

  constructor(private readonly config: MeilisearchConfig) {}

  ensure(): Promise<void> {
    this.applied ??= meilisearchRequest<unknown>(
      this.config,
      "configuration de l'index de FAQ",
      "PATCH",
      `/indexes/${FAQ_INDEX}/settings`,
      INDEX_SETTINGS,
    ).then(
      () => undefined,
      (error: unknown) => {
        // Retry on the next call instead of caching the failure.
        this.applied = null;
        throw error;
      },
    );
    return this.applied;
  }
}
