import type { FaqSearchPort } from "./faq-search.port";
import { MessageSearchUnavailableError } from "./message-search.errors";

/** Used when Meilisearch is not configured. */
export class UnavailableFaqSearch implements FaqSearchPort {
  async search(): Promise<never> {
    throw new MessageSearchUnavailableError();
  }
}
