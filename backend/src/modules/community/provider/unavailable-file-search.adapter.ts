import type { FileSearchPort, FileSearchResult } from "./file-search.port";
import { MessageSearchUnavailableError } from "./message-search.errors";

/** Used when Meilisearch is not configured. */
export class UnavailableFileSearch implements FileSearchPort {
  async search(): Promise<FileSearchResult> {
    throw new MessageSearchUnavailableError();
  }
}
