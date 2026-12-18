import { rainbowConfig } from "../../../config/rainbow.config";
import { FileStorageFailedError } from "./file-storage.errors";
import type { FileStoragePort, IncomingFile } from "./file-storage.port";
import { rainbowUserHeaders, readRainbowErrorMessage } from "./rainbow-http";

const FILE_STORAGE = "/api/rainbow/filestorage/v1.0/files";
const FILE_SERVER = "/api/rainbow/fileserver/v1.0";
// Moving a file of several megabytes can outlast the 10 s used for Rainbow's other calls.
const TRANSFER_TIMEOUT_MS = 60_000;
// Rainbow's own SDK never splits an upload into more than 100 parts.
const MAX_UPLOAD_PARTS = 100;

/** Server-wide transfer limits, in bytes; absent means "no need to split". */
interface Capabilities {
  maxChunkSizeUpload?: number;
  maxChunkSizeDownload?: number;
}

interface RequestOptions {
  json?: unknown;
  bytes?: Buffer;
  range?: string;
  /** Downloads are binary: don't ask for JSON. */
  binary?: boolean;
}

/**
 * Stores message attachments in Rainbow's file storage, through the same REST routes as
 * Rainbow's official SDK: a file descriptor is created with the channel's bubble as viewer (so
 * its members can read the file in Rainbow too), then its content is uploaded, in parts when it
 * exceeds the server's chunk size.
 */
export class RainbowFileStorageProvider implements FileStoragePort {
  private capabilities?: Promise<Capabilities>;

  async uploadToBubble(userToken: string, bubbleId: string, file: IncomingFile): Promise<string> {
    const fileId = await this.createDescriptor(userToken, bubbleId, file);
    try {
      await this.uploadContent(userToken, fileId, file.content);
    } catch (error) {
      // Don't leave an empty descriptor behind in the user's storage.
      await this.remove(userToken, fileId).catch((cleanupError: unknown) => {
        console.error(
          `[rainbow-files] suppression du fichier ${fileId} impossible :`,
          cleanupError,
        );
      });
      throw error;
    }
    return fileId;
  }

  async download(token: string, fileId: string, size: number): Promise<Buffer> {
    const path = `${FILE_SERVER}/files/${encodeURIComponent(fileId)}`;
    const { maxChunkSizeDownload } = await this.getCapabilities(token);
    if (!maxChunkSizeDownload || size <= maxChunkSizeDownload) {
      return this.readBytes(token, path);
    }

    const parts: Buffer[] = [];
    for (let start = 0; start < size; start += maxChunkSizeDownload) {
      const end = Math.min(start + maxChunkSizeDownload, size) - 1;
      parts.push(await this.readBytes(token, path, `bytes=${start}-${end}`));
    }
    return Buffer.concat(parts);
  }

  async remove(userToken: string, fileId: string): Promise<void> {
    await this.send(
      userToken,
      "suppression",
      "DELETE",
      `${FILE_STORAGE}/${encodeURIComponent(fileId)}`,
    );
  }

  private async createDescriptor(
    userToken: string,
    bubbleId: string,
    file: IncomingFile,
  ): Promise<string> {
    const step = "création du descripteur";
    const dot = file.name.lastIndexOf(".");
    const extension = dot > 0 ? file.name.slice(dot + 1).toLowerCase() : "";
    const response = await this.send(userToken, step, "POST", FILE_STORAGE, {
      json: {
        fileName: file.name,
        extension,
        size: file.size,
        viewers: [{ viewerId: bubbleId, type: "room" }],
      },
    });

    const json = (await response.json().catch(() => null)) as { data?: { id?: unknown } } | null;
    const id = json?.data?.id;
    if (typeof id !== "string" || id === "") {
      throw new FileStorageFailedError(step, "réponse Rainbow inattendue");
    }
    return id;
  }

  private async uploadContent(userToken: string, fileId: string, content: Buffer): Promise<void> {
    const path = `${FILE_SERVER}/files/${encodeURIComponent(fileId)}`;
    const { maxChunkSizeUpload } = await this.getCapabilities(userToken);
    if (!maxChunkSizeUpload || content.length <= maxChunkSizeUpload) {
      await this.send(userToken, "envoi du contenu", "PUT", path, { bytes: content });
      return;
    }

    const partSize =
      content.length >= MAX_UPLOAD_PARTS * maxChunkSizeUpload
        ? Math.floor(content.length / MAX_UPLOAD_PARTS) + 1024
        : maxChunkSizeUpload;
    for (let index = 0, start = 0; start < content.length; index += 1, start += partSize) {
      await this.send(userToken, `envoi de la partie ${index}`, "PUT", `${path}/parts/${index}`, {
        bytes: content.subarray(start, start + partSize),
      });
    }
    await this.send(userToken, "fin de l'envoi", "PUT", `${path}/parts/end`, {
      bytes: Buffer.alloc(0),
    });
  }

  /**
   * The server's limits are the same for every user, so they are read once. If they can't be
   * read, files are sent in one request (fine for the default 10 MB limit) and the read is
   * retried on the next transfer.
   */
  private getCapabilities(token: string): Promise<Capabilities> {
    this.capabilities ??= this.send(token, "capacités", "GET", `${FILE_SERVER}/capabilities`)
      .then(async (response) => {
        const json = (await response.json().catch(() => null)) as { data?: Capabilities } | null;
        return json?.data ?? {};
      })
      .catch((error: unknown) => {
        console.error("[rainbow-files] lecture des capacités impossible :", error);
        this.capabilities = undefined;
        return {};
      });
    return this.capabilities;
  }

  private async readBytes(token: string, path: string, range?: string): Promise<Buffer> {
    const response = await this.send(token, "téléchargement", "GET", path, { range, binary: true });
    return Buffer.from(await response.arrayBuffer());
  }

  private async send(
    token: string,
    step: string,
    method: string,
    path: string,
    options: RequestOptions = {},
  ): Promise<Response> {
    const headers: Record<string, string> = { ...rainbowUserHeaders(token) };
    if (options.binary) headers.Accept = "*/*";
    if (options.range) headers.Range = options.range;

    let body: string | Uint8Array | undefined;
    if (options.json !== undefined) {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(options.json);
    } else if (options.bytes) {
      headers["Content-Type"] = "application/octet-stream";
      const bytes = options.bytes;
      body = new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    }

    const response = await fetch(`${rainbowConfig.host}${path}`, {
      method,
      headers,
      body,
      signal: AbortSignal.timeout(TRANSFER_TIMEOUT_MS),
    });
    if (!response.ok) {
      throw new FileStorageFailedError(step, await readRainbowErrorMessage(response));
    }
    return response;
  }
}
