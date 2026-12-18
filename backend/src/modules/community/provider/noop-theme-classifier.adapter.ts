import type { ThemeClassifierPort } from "./theme-classifier.port";

/** Used when Meilisearch is not configured: communities are left unclassified. */
export class NoopThemeClassifier implements ThemeClassifierPort {
  async classify(): Promise<null> {
    return null;
  }
}
