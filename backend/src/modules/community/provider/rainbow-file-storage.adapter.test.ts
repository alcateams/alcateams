import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../config/rainbow.config", () => ({
  rainbowConfig: { host: "https://rainbow.test" },
}));

import { FileStorageFailedError } from "./file-storage.errors";
import { RainbowFileStorageProvider } from "./rainbow-file-storage.adapter";

const STORAGE = "/api/rainbow/filestorage/v1.0/files";
const SERVER = "/api/rainbow/fileserver/v1.0";
const CONTENT = Buffer.from("0123456789");
const file = { name: "Programme.PDF", mimeType: "application/pdf", size: 10, content: CONTENT };

type Route = (init: RequestInit | undefined) => Response;

/** Answers each Rainbow call by method + path, and records the calls in order. */
const stubRainbow = (capabilities: object, overrides: Record<string, Route> = {}) => {
  const routes: Record<string, Route> = {
    [`POST ${STORAGE}`]: () => Response.json({ data: { id: "file-1" } }),
    [`GET ${SERVER}/capabilities`]: () => Response.json({ data: capabilities }),
    [`PUT ${SERVER}/files/file-1`]: () => new Response(null, { status: 200 }),
    [`PUT ${SERVER}/files/file-1/parts/0`]: () => new Response(null, { status: 200 }),
    [`PUT ${SERVER}/files/file-1/parts/1`]: () => new Response(null, { status: 200 }),
    [`PUT ${SERVER}/files/file-1/parts/2`]: () => new Response(null, { status: 200 }),
    [`PUT ${SERVER}/files/file-1/parts/end`]: () => new Response(null, { status: 200 }),
    [`DELETE ${STORAGE}/file-1`]: () => Response.json({}),
    [`GET ${SERVER}/files/file-1`]: (init) => {
      // Serve the requested byte range, inclusive, like Rainbow's file server.
      const range = new Headers(init?.headers).get("Range");
      if (!range) return new Response(new Uint8Array(CONTENT));
      const [start = 0, end = 0] = range.replace("bytes=", "").split("-").map(Number);
      return new Response(new Uint8Array(CONTENT.subarray(start, end + 1)), { status: 206 });
    },
    ...overrides,
  };
  const fetchMock = vi.fn<typeof fetch>(async (url, init) => {
    const key = `${init?.method} ${new URL(String(url)).pathname}`;
    const route = routes[key];
    if (!route) throw new Error(`unexpected call ${key}`);
    return route(init);
  });
  vi.stubGlobal("fetch", fetchMock);
  return {
    fetchMock,
    calls: () =>
      fetchMock.mock.calls.map(([url, init]) => `${init?.method} ${new URL(String(url)).pathname}`),
  };
};

describe("RainbowFileStorageProvider", () => {
  beforeEach(() => vi.spyOn(console, "error").mockImplementation(() => {}));
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("creates a descriptor shared with the bubble, then uploads the content at once", async () => {
    const { fetchMock, calls } = stubRainbow({ maxChunkSizeUpload: 1000 });

    const fileId = await new RainbowFileStorageProvider().uploadToBubble(
      "user-token",
      "room-1",
      file,
    );

    expect(fileId).toBe("file-1");
    expect(calls()).toEqual([
      `POST ${STORAGE}`,
      `GET ${SERVER}/capabilities`,
      `PUT ${SERVER}/files/file-1`,
    ]);
    const createInit = fetchMock.mock.calls[0]?.[1];
    expect(JSON.parse(String(createInit?.body))).toEqual({
      fileName: "Programme.PDF",
      extension: "pdf",
      size: 10,
      viewers: [{ viewerId: "room-1", type: "room" }],
    });
    const uploadInit = fetchMock.mock.calls[2]?.[1];
    expect(new Headers(uploadInit?.headers).get("Content-Type")).toBe("application/octet-stream");
    expect(new Headers(uploadInit?.headers).get("Authorization")).toBe("Bearer user-token");
  });

  it("uploads a file larger than the server's chunk size in numbered parts", async () => {
    const { fetchMock, calls } = stubRainbow({ maxChunkSizeUpload: 4 });

    await new RainbowFileStorageProvider().uploadToBubble("user-token", "room-1", file);

    expect(calls().slice(2)).toEqual([
      `PUT ${SERVER}/files/file-1/parts/0`,
      `PUT ${SERVER}/files/file-1/parts/1`,
      `PUT ${SERVER}/files/file-1/parts/2`,
      `PUT ${SERVER}/files/file-1/parts/end`,
    ]);
    const partSizes = fetchMock.mock.calls
      .slice(2, 5)
      .map(([, init]) => (init?.body as Uint8Array | undefined)?.byteLength);
    expect(partSizes).toEqual([4, 4, 2]);
  });

  it("deletes the descriptor when the content upload fails", async () => {
    const { calls } = stubRainbow(
      {},
      {
        [`PUT ${SERVER}/files/file-1`]: () =>
          Response.json({ errorDetails: "quota" }, { status: 403 }),
      },
    );

    await expect(
      new RainbowFileStorageProvider().uploadToBubble("user-token", "room-1", file),
    ).rejects.toBeInstanceOf(FileStorageFailedError);
    expect(calls()).toContain(`DELETE ${STORAGE}/file-1`);
  });

  it("still uploads at once when the capabilities can't be read", async () => {
    const { calls } = stubRainbow(
      {},
      { [`GET ${SERVER}/capabilities`]: () => new Response(null, { status: 500 }) },
    );

    await new RainbowFileStorageProvider().uploadToBubble("user-token", "room-1", file);

    expect(calls()).toContain(`PUT ${SERVER}/files/file-1`);
  });

  it("downloads a large file in byte ranges and reassembles it", async () => {
    const { fetchMock } = stubRainbow({ maxChunkSizeDownload: 4 });

    const content = await new RainbowFileStorageProvider().download("admin-token", "file-1", 10);

    expect(content.equals(CONTENT)).toBe(true);
    const ranges = fetchMock.mock.calls
      .filter(([url]) => new URL(String(url)).pathname === `${SERVER}/files/file-1`)
      .map(([, init]) => new Headers(init?.headers).get("Range"));
    expect(ranges).toEqual(["bytes=0-3", "bytes=4-7", "bytes=8-9"]);
  });
});
