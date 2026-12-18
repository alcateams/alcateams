import { type MeilisearchConfig, meilisearchRequest, THEMES_INDEX } from "./meilisearch-http";
import type { ThemeClassifierPort } from "./theme-classifier.port";

export const THEME_EMBEDDER = "theme";

/** Applied by `pnpm search:themes`, not at runtime: the first application downloads the model. */
export const THEME_INDEX_SETTINGS = {
  searchableAttributes: ["label", "description"],
  embedders: {
    [THEME_EMBEDDER]: {
      source: "huggingFace",
      // Multilingual (French included), small enough to run on a CPU.
      model: "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2",
      documentTemplate: "{{doc.label}} : {{doc.description}}",
    },
  },
};

// shortcut: guessed threshold, calibrate it with the scores `pnpm search:themes` prints.
export const MIN_THEME_SCORE = 0.5;

// Classification runs before the bubbles are created: the user creating a community waits on it.
export const THEME_REQUEST_TIMEOUT_MS = 2_000;

interface SearchResponse {
  hits: { id: string; _rankingScore: number }[];
}

/** Classifies by semantic similarity against the `themes` index, embedded locally by Meilisearch. */
export class MeilisearchThemeClassifier implements ThemeClassifierPort {
  constructor(
    private readonly config: MeilisearchConfig,
    private readonly timeoutMs = THEME_REQUEST_TIMEOUT_MS,
  ) {}

  /** The closest theme and its similarity score, whatever the score. */
  async match(text: string): Promise<{ themeId: string; score: number } | null> {
    const { hits } = await meilisearchRequest<SearchResponse>(
      this.config,
      "classification par thème",
      "POST",
      `/indexes/${THEMES_INDEX}/search`,
      {
        q: text,
        limit: 1,
        // Purely semantic: keyword ranking would favour themes that merely repeat a word.
        hybrid: { embedder: THEME_EMBEDDER, semanticRatio: 1 },
        showRankingScore: true,
        attributesToRetrieve: ["id"],
      },
      this.timeoutMs,
    );
    const best = hits[0];
    return best ? { themeId: best.id, score: best._rankingScore } : null;
  }

  async classify(text: string): Promise<string | null> {
    try {
      const best = await this.match(text);
      return best && best.score >= MIN_THEME_SCORE ? best.themeId : null;
    } catch (error) {
      console.error("[themes] classification impossible :", error);
      return null;
    }
  }
}
