import { meilisearchConfig } from "../../../config/meilisearch.config";
import type { FileSearchPort } from "./file-search.port";
import { MeilisearchFileSearch } from "./meilisearch-file-search.adapter";
import { UnavailableFileSearch } from "./unavailable-file-search.adapter";
import type { FaqIndexerPort } from "./faq-indexer.port";
import type { FaqSearchPort } from "./faq-search.port";
import { MeilisearchFaqIndexer } from "./meilisearch-faq-indexer.adapter";
import { MeilisearchFaqSearch } from "./meilisearch-faq-search.adapter";
import { MeilisearchMessageIndexer } from "./meilisearch-message-indexer.adapter";
import { MeilisearchMessageSearch } from "./meilisearch-message-search.adapter";
import type { MessageIndexerPort } from "./message-indexer.port";
import type { MessageSearchPort } from "./message-search.port";
import { MeilisearchThemeClassifier } from "./meilisearch-theme-classifier.adapter";
import { NoopThemeClassifier } from "./noop-theme-classifier.adapter";
import type { ThemeClassifierPort } from "./theme-classifier.port";
import { NoopMessageIndexer } from "./noop-message-indexer.adapter";
import { NoopFaqIndexer } from "./noop-faq-indexer.adapter";
import { UnavailableFaqSearch } from "./unavailable-faq-search.adapter";
import { UnavailableMessageSearch } from "./unavailable-message-search.adapter";

let warned = false;
function warnIfDisabled() {
  if (meilisearchConfig || warned) return;
  warned = true;
  console.warn(
    "[search] MEILISEARCH_HOST/MEILISEARCH_API_KEY absents : messages et FAQ non indexés, recherche indisponible.",
  );
}

export function createMessageIndexer(): MessageIndexerPort {
  warnIfDisabled();
  return meilisearchConfig
    ? new MeilisearchMessageIndexer(meilisearchConfig)
    : new NoopMessageIndexer();
}

export function createMessageSearch(): MessageSearchPort {
  warnIfDisabled();
  return meilisearchConfig
    ? new MeilisearchMessageSearch(meilisearchConfig)
    : new UnavailableMessageSearch();
}

export function createFileSearch(): FileSearchPort {
  warnIfDisabled();
  return meilisearchConfig
    ? new MeilisearchFileSearch(meilisearchConfig)
    : new UnavailableFileSearch();
}

export function createFaqIndexer(): FaqIndexerPort {
  warnIfDisabled();
  return meilisearchConfig ? new MeilisearchFaqIndexer(meilisearchConfig) : new NoopFaqIndexer();
}

export function createFaqSearch(): FaqSearchPort {
  warnIfDisabled();
  return meilisearchConfig
    ? new MeilisearchFaqSearch(meilisearchConfig)
    : new UnavailableFaqSearch();
}

export function createThemeClassifier(): ThemeClassifierPort {
  warnIfDisabled();
  return meilisearchConfig
    ? new MeilisearchThemeClassifier(meilisearchConfig)
    : new NoopThemeClassifier();
}
