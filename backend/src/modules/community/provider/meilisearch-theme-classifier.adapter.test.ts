import { afterEach, describe, expect, it, vi } from "vitest";
import {
  MeilisearchThemeClassifier,
  MIN_THEME_SCORE,
  THEME_REQUEST_TIMEOUT_MS,
} from "./meilisearch-theme-classifier.adapter";

const CONFIG = { host: "https://meili.test", apiKey: "key" };

const stubFetch = (response: Response) => {
  const fetchMock = vi.fn<typeof fetch>(async () => response);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
};

describe("MeilisearchThemeClassifier", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("sends a purely semantic search and returns the best theme above the threshold", async () => {
    const fetchMock = stubFetch(
      Response.json({ hits: [{ id: "jeux", _rankingScore: MIN_THEME_SCORE + 0.1 }] }),
    );

    const themeId = await new MeilisearchThemeClassifier(CONFIG).classify("Club d'échecs");

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(String(url)).toBe("https://meili.test/indexes/themes/search");
    expect(JSON.parse(String(init?.body))).toMatchObject({
      q: "Club d'échecs",
      limit: 1,
      hybrid: { embedder: "theme", semanticRatio: 1 },
      showRankingScore: true,
    });
    expect(themeId).toBe("jeux");
  });

  it("leaves a weak match unclassified", async () => {
    stubFetch(Response.json({ hits: [{ id: "jeux", _rankingScore: MIN_THEME_SCORE - 0.1 }] }));

    expect(await new MeilisearchThemeClassifier(CONFIG).classify("bla")).toBeNull();
  });

  it("returns null instead of throwing when Meilisearch fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    stubFetch(Response.json({ message: "index not found" }, { status: 404 }));

    expect(await new MeilisearchThemeClassifier(CONFIG).classify("Club d'échecs")).toBeNull();
  });

  it("gives up after THEME_REQUEST_TIMEOUT_MS by default", async () => {
    const timeout = vi.spyOn(AbortSignal, "timeout");
    stubFetch(Response.json({ hits: [] }));

    await new MeilisearchThemeClassifier(CONFIG).classify("Club d'échecs");

    expect(THEME_REQUEST_TIMEOUT_MS).toBe(2_000);
    expect(timeout).toHaveBeenCalledWith(THEME_REQUEST_TIMEOUT_MS);
  });

  it("accepts a longer timeout for the setup script", async () => {
    const timeout = vi.spyOn(AbortSignal, "timeout");
    stubFetch(Response.json({ hits: [] }));

    await new MeilisearchThemeClassifier(CONFIG, 30_000).match("Club d'échecs");

    expect(timeout).toHaveBeenCalledWith(30_000);
  });
});
