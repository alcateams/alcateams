import { afterEach, describe, expect, it, vi } from "vitest";
import { MeilisearchFaqSearch } from "./meilisearch-faq-search.adapter";
import { MessageSearchUnavailableError } from "./message-search.errors";

const CONFIG = { host: "https://meili.test", apiKey: "key" };
const query = { query: "mot de passe", communityIds: ["c1", 'c"2'], limit: 3 };

const stubFetch = (response: Response) => {
  // The first search configures the index; only the search call gets the given response.
  const fetchMock = vi.fn<typeof fetch>(async (_url, init) =>
    init?.method === "PATCH" ? Response.json({ taskUid: 1 }, { status: 202 }) : response,
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
};

describe("MeilisearchFaqSearch", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("filters on the communities and maps highlighted hits", async () => {
    const fetchMock = stubFetch(
      Response.json({
        hits: [
          {
            id: "f1",
            communityId: "c1",
            question: "Mot de passe oublié ?",
            answer: "Cliquez sur le lien.",
            updatedAt: 1,
            _formatted: {
              question: "Mot de passe oublié ?",
              answer: "Cliquez sur le lien.",
            },
          },
        ],
      }),
    );

    const hits = await new MeilisearchFaqSearch(CONFIG).search(query);

    const [url, init] = fetchMock.mock.calls[1]!;
    expect(String(url)).toBe("https://meili.test/indexes/faq/search");
    expect(JSON.parse(String(init?.body))).toMatchObject({
      q: "mot de passe",
      filter: ['communityId IN ["c1", "c\\"2"]'],
      limit: 3,
    });
    expect(hits).toEqual([
      {
        id: "f1",
        communityId: "c1",
        question: [
          { text: "Mot", highlighted: true },
          { text: " de passe oublié ?", highlighted: false },
        ],
        answer: [{ text: "Cliquez sur le lien.", highlighted: false }],
      },
    ]);
  });

  it("does not query the engine without any community", async () => {
    const fetchMock = stubFetch(Response.json({}));
    await expect(
      new MeilisearchFaqSearch(CONFIG).search({ ...query, communityIds: [] }),
    ).resolves.toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("reports the engine as unavailable when it fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    stubFetch(Response.json({ message: "invalid key" }, { status: 403 }));
    await expect(new MeilisearchFaqSearch(CONFIG).search(query)).rejects.toThrow(
      MessageSearchUnavailableError,
    );
  });
});
