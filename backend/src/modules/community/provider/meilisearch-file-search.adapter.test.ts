import { afterEach, describe, expect, it, vi } from "vitest";
import { HIGHLIGHT_END, HIGHLIGHT_START } from "./meilisearch-message-search.adapter";
import { MeilisearchFileSearch } from "./meilisearch-file-search.adapter";
import { MessageSearchUnavailableError } from "./message-search.errors";

const CONFIG = { host: "https://meili.test", apiKey: "key" };

const query = {
  query: "budget",
  subGroupIds: ["s1", 's"2'],
  sort: "relevance" as const,
  limit: 20,
  offset: 0,
};

const stubFetch = (response: Response) => {
  // The first search configures the index; only the search call gets the given response.
  const fetchMock = vi.fn<typeof fetch>(async (_url, init) =>
    init?.method === "PATCH" ? Response.json({ taskUid: 1 }, { status: 202 }) : response,
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
};

const searchBody = (fetchMock: ReturnType<typeof stubFetch>) =>
  JSON.parse(String(fetchMock.mock.calls[1]![1]?.body));

describe("MeilisearchFileSearch", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("filters on files of the given channels", async () => {
    const fetchMock = stubFetch(Response.json({ hits: [] }));
    await new MeilisearchFileSearch(CONFIG).search({ ...query, category: "pdf" });

    const body = searchBody(fetchMock);
    expect(String(fetchMock.mock.calls[1]![0])).toBe("https://meili.test/indexes/messages/search");
    expect(body).toMatchObject({
      q: "budget",
      filter: [
        "hasAttachment = true",
        'subGroupId IN ["s1", "s\\"2"]',
        'attachmentCategory = "pdf"',
      ],
      attributesToSearchOn: ["attachmentName", "text"],
      attributesToHighlight: ["attachmentName"],
    });
    expect(body).not.toHaveProperty("attributesToCrop");
  });

  it("sorts by date when asked", async () => {
    const fetchMock = stubFetch(Response.json({ hits: [] }));
    await new MeilisearchFileSearch(CONFIG).search({ ...query, sort: "recent" });
    expect(searchBody(fetchMock).sort).toEqual(["createdAt:desc"]);

    const relevance = stubFetch(Response.json({ hits: [] }));
    await new MeilisearchFileSearch(CONFIG).search(query);
    expect(searchBody(relevance)).not.toHaveProperty("sort");
  });

  it("maps hits with the highlighted file name", async () => {
    stubFetch(
      Response.json({
        hits: [
          {
            id: "m1",
            communityId: "c1",
            subGroupId: "s1",
            authorId: "u1",
            authorPseudo: "alice",
            text: "",
            createdAt: Date.parse("2026-10-23T10:00:00Z"),
            attachmentName: "budget.xlsx",
            attachmentCategory: "spreadsheet",
            attachmentSize: 2048,
            attachmentMimeType: "application/vnd.ms-excel",
            hasAttachment: true,
            _formatted: { attachmentName: `${HIGHLIGHT_START}budget${HIGHLIGHT_END}.xlsx` },
          },
        ],
        estimatedTotalHits: 1,
      }),
    );

    const result = await new MeilisearchFileSearch(CONFIG).search(query);

    expect(result.total).toBe(1);
    expect(result.hits[0]).toMatchObject({
      id: "m1",
      createdAt: new Date("2026-10-23T10:00:00Z"),
      attachment: {
        name: [
          { text: "budget", highlighted: true },
          { text: ".xlsx", highlighted: false },
        ],
        mimeType: "application/vnd.ms-excel",
        size: 2048,
        category: "spreadsheet",
      },
    });
  });

  it("reports an engine failure as unavailable", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    stubFetch(Response.json({ message: "boom" }, { status: 500 }));
    await expect(new MeilisearchFileSearch(CONFIG).search(query)).rejects.toThrow(
      MessageSearchUnavailableError,
    );
  });
});
