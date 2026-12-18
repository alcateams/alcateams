import { afterEach, describe, expect, it, vi } from "vitest";
import type { IndexedFaqEntry } from "./faq-indexer.port";
import { MeilisearchFaqIndexer } from "./meilisearch-faq-indexer.adapter";

const CONFIG = { host: "https://meili.test", apiKey: "key" };

const entry: IndexedFaqEntry = {
  id: "faq-1",
  communityId: "community-1",
  question: "Comment réinitialiser mon mot de passe ?",
  answer: "Via la page de connexion.",
  updatedAt: new Date("2026-10-01T00:00:00Z"),
};

const stubFetch = () => {
  const fetchMock = vi.fn<typeof fetch>(async () =>
    Response.json({ taskUid: 1, status: "enqueued" }, { status: 202 }),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
};

describe("MeilisearchFaqIndexer", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("makes no call without entries", async () => {
    const fetchMock = stubFetch();
    await new MeilisearchFaqIndexer(CONFIG).index([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("configures the index once, then adds the documents", async () => {
    const fetchMock = stubFetch();
    const indexer = new MeilisearchFaqIndexer(CONFIG);

    await indexer.index([entry]);
    await indexer.index([entry]);

    expect(fetchMock.mock.calls.map(([url, init]) => [init?.method, String(url)])).toEqual([
      ["PATCH", "https://meili.test/indexes/faq/settings"],
      ["POST", "https://meili.test/indexes/faq/documents?primaryKey=id"],
      ["POST", "https://meili.test/indexes/faq/documents?primaryKey=id"],
    ]);
    expect(JSON.parse(String(fetchMock.mock.calls[0]![1]?.body))).toMatchObject({
      searchableAttributes: ["question", "answer"],
      filterableAttributes: ["communityId"],
    });
    expect(JSON.parse(String(fetchMock.mock.calls[1]![1]?.body))).toEqual([
      { ...entry, updatedAt: Date.parse("2026-10-01T00:00:00Z") },
    ]);
  });

  it("deletes a document by id", async () => {
    const fetchMock = stubFetch();
    await new MeilisearchFaqIndexer(CONFIG).remove("faq-1");
    const [url, init] = fetchMock.mock.calls.at(-1)!;
    expect([init?.method, String(url)]).toEqual([
      "DELETE",
      "https://meili.test/indexes/faq/documents/faq-1",
    ]);
  });

  it("sends writes in order even when an earlier one is slow", async () => {
    let releaseAdd!: () => void;
    const sent: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>(async (url, init) => {
        const label = `${init?.method} ${String(url).split("/indexes/faq")[1]}`;
        if (label.startsWith("POST /documents")) {
          await new Promise<void>((resolve) => (releaseAdd = resolve));
        }
        sent.push(label);
        return Response.json({ taskUid: 1 }, { status: 202 });
      }),
    );
    const indexer = new MeilisearchFaqIndexer(CONFIG);

    const add = indexer.index([entry]);
    const remove = indexer.remove("faq-1");
    await vi.waitFor(() => expect(releaseAdd).toBeDefined());
    releaseAdd();
    await Promise.all([add, remove]);

    expect(sent).toEqual([
      "PATCH /settings",
      "POST /documents?primaryKey=id",
      "DELETE /documents/faq-1",
    ]);
  });

  it("keeps sending writes after one fails", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ taskUid: 1 }, { status: 202 }))
      .mockResolvedValueOnce(Response.json({ message: "boom" }, { status: 500 }))
      .mockResolvedValue(Response.json({ taskUid: 2 }, { status: 202 }));
    vi.stubGlobal("fetch", fetchMock);
    const indexer = new MeilisearchFaqIndexer(CONFIG);

    await expect(indexer.index([entry])).rejects.toThrow();
    await expect(indexer.remove("faq-1")).resolves.toBeUndefined();
  });

  it("empties the whole index", async () => {
    const fetchMock = stubFetch();
    await new MeilisearchFaqIndexer(CONFIG).clear();
    const [url, init] = fetchMock.mock.calls.at(-1)!;
    expect([init?.method, String(url)]).toEqual([
      "DELETE",
      "https://meili.test/indexes/faq/documents",
    ]);
  });
});
