import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../config/rainbow.config", () => ({
  rainbowConfig: { host: "https://rainbow.test" },
}));

import { FileDownloadFailedError, FileUploadFailedError } from "./file-storage.errors";
import { RainbowFileStorage } from "./rainbow-file-storage.adapter";

const DESCRIPTORS = "/api/rainbow/filestorage/v1.0/files";
const CONTENT = "/api/rainbow/fileserver/v1.0/files/file-1";
const file = {
  bubbleId: "room-1",
  fileName: "photo.png",
  extension: "png",
  data: new Uint8Array([1, 2, 3]),
};

/** Answers each Rainbow call by method + path, and records the calls in order. */
const stubRainbow = (overrides: Record<string, Response> = {}) => {
  const routes: Record<string, () => Response> = {
    [`POST ${DESCRIPTORS}`]: () => Response.json({ data: { id: "file-1" } }),
    [`PUT ${CONTENT}`]: () => Response.json({ data: {} }),
    [`DELETE ${DESCRIPTORS}/file-1`]: () => Response.json({}),
    [`GET ${CONTENT}`]: () => new Response(new Uint8Array([9, 8, 7])),
  };
  const fetchMock = vi.fn<typeof fetch>(async (url, init) => {
    const key = `${init?.method ?? "GET"} ${new URL(String(url)).pathname}`;
    const response = overrides[key] ?? routes[key]?.();
    if (!response) throw new Error(`unexpected call ${key}`);
    return response;
  });
  vi.stubGlobal("fetch", fetchMock);
  return {
    fetchMock,
    calls: () =>
      fetchMock.mock.calls.map(
        ([url, init]) => `${init?.method ?? "GET"} ${new URL(String(url)).pathname}`,
      ),
  };
};

describe("RainbowFileStorage", () => {
  beforeEach(() => vi.spyOn(console, "error").mockImplementation(() => {}));
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("creates a descriptor shared with the bubble, then uploads the bytes", async () => {
    const { fetchMock, calls } = stubRainbow();

    await expect(new RainbowFileStorage().upload("token", file)).resolves.toBe("file-1");

    expect(calls()).toEqual([`POST ${DESCRIPTORS}`, `PUT ${CONTENT}`]);
    expect(JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body))).toEqual({
      fileName: "photo.png",
      extension: "png",
      size: 3,
      viewers: [{ viewerId: "room-1", type: "room" }],
    });
    const upload = fetchMock.mock.calls[1]?.[1];
    expect(upload?.body).toBe(file.data);
    expect(upload?.headers).toMatchObject({
      Authorization: "Bearer token",
      "Content-Type": "application/octet-stream",
    });
  });

  it("reports a refused descriptor without uploading", async () => {
    const { calls } = stubRainbow({
      [`POST ${DESCRIPTORS}`]: Response.json({ errorDetails: "quota exceeded" }, { status: 403 }),
    });

    await expect(new RainbowFileStorage().upload("token", file)).rejects.toThrow(
      new FileUploadFailedError("quota exceeded"),
    );
    expect(calls()).toEqual([`POST ${DESCRIPTORS}`]);
  });

  it("deletes the empty descriptor when the upload fails", async () => {
    const { calls } = stubRainbow({
      [`PUT ${CONTENT}`]: new Response("<html>Bad Gateway</html>", { status: 502 }),
    });

    await expect(new RainbowFileStorage().upload("token", file)).rejects.toThrow(
      new FileUploadFailedError("HTTP 502"),
    );
    expect(calls()).toEqual([
      `POST ${DESCRIPTORS}`,
      `PUT ${CONTENT}`,
      `DELETE ${DESCRIPTORS}/file-1`,
    ]);
  });

  it("downloads a file's bytes", async () => {
    stubRainbow();

    await expect(new RainbowFileStorage().download("token", "file-1")).resolves.toEqual(
      new Uint8Array([9, 8, 7]),
    );
  });

  it("reports a file Rainbow won't serve", async () => {
    stubRainbow({
      [`GET ${CONTENT}`]: Response.json({ errorDetails: "not found" }, { status: 404 }),
    });

    await expect(new RainbowFileStorage().download("token", "file-1")).rejects.toThrow(
      new FileDownloadFailedError("not found"),
    );
  });
});
