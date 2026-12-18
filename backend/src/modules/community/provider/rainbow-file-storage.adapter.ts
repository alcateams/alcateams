import { rainbowConfig } from "../../../config/rainbow.config";
import { FileDownloadFailedError, FileUploadFailedError } from "./file-storage.errors";
import type { FileStoragePort, ImageUpload } from "./file-storage.port";
import { rainbowUserHeaders, readRainbowErrorMessage } from "./rainbow-http";

type RainbowFileDescriptorResponse = { data?: { id?: unknown } };

const FILE_STORAGE_ENDPOINT = "/api/rainbow/filestorage/v1.0/files";
const FILE_SERVER_ENDPOINT = "/api/rainbow/fileserver/v1.0/files";
// Images take longer than the other Rainbow calls to go through.
const FILE_TRANSFER_TIMEOUT_MS = 30_000;

/** Path of a stored file's content, also the URL Rainbow clients load an attachment from. */
export function rainbowFileContentPath(fileId: string): string {
  return `${FILE_SERVER_ENDPOINT}/${encodeURIComponent(fileId)}`;
}

/**
 * Rainbow-backed file storage. Storing a file takes two calls, as the Rainbow SDKs do: a file
 * descriptor (its name, size and viewers) in the file storage, then its content in the file
 * server. Making the bubble a viewer lets every member of the bubble see the file.
 */
export class RainbowFileStorage implements FileStoragePort {
  async upload(userToken: string, file: ImageUpload): Promise<string> {
    const fileId = await this.createDescriptor(userToken, file);

    const response = await fetch(`${rainbowConfig.host}${rainbowFileContentPath(fileId)}`, {
      method: "PUT",
      headers: { ...rainbowUserHeaders(userToken), "Content-Type": "application/octet-stream" },
      body: file.data,
      signal: AbortSignal.timeout(FILE_TRANSFER_TIMEOUT_MS),
    });
    if (!response.ok) {
      const reason = await readRainbowErrorMessage(response);
      await this.deleteDescriptor(userToken, fileId);
      throw new FileUploadFailedError(reason);
    }
    return fileId;
  }

  async download(token: string, fileId: string): Promise<Uint8Array> {
    const response = await fetch(`${rainbowConfig.host}${rainbowFileContentPath(fileId)}`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(FILE_TRANSFER_TIMEOUT_MS),
    });
    if (!response.ok) {
      throw new FileDownloadFailedError(await readRainbowErrorMessage(response));
    }
    return new Uint8Array(await response.arrayBuffer());
  }

  private async createDescriptor(userToken: string, file: ImageUpload): Promise<string> {
    const response = await fetch(`${rainbowConfig.host}${FILE_STORAGE_ENDPOINT}`, {
      method: "POST",
      headers: { ...rainbowUserHeaders(userToken), "Content-Type": "application/json" },
      body: JSON.stringify({
        fileName: file.fileName,
        extension: file.extension,
        size: file.data.byteLength,
        viewers: [{ viewerId: file.bubbleId, type: "room" }],
      }),
      signal: AbortSignal.timeout(FILE_TRANSFER_TIMEOUT_MS),
    });
    if (!response.ok) {
      throw new FileUploadFailedError(await readRainbowErrorMessage(response));
    }

    const descriptor = (await response.json().catch(() => null)) as RainbowFileDescriptorResponse;
    const fileId = descriptor?.data?.id;
    if (typeof fileId !== "string" || fileId === "") {
      throw new FileUploadFailedError("réponse Rainbow inattendue");
    }
    return fileId;
  }

  /** Best effort: an empty descriptor left behind only costs the user some storage quota. */
  private async deleteDescriptor(userToken: string, fileId: string): Promise<void> {
    await fetch(`${rainbowConfig.host}${FILE_STORAGE_ENDPOINT}/${encodeURIComponent(fileId)}`, {
      method: "DELETE",
      headers: rainbowUserHeaders(userToken),
      signal: AbortSignal.timeout(FILE_TRANSFER_TIMEOUT_MS),
    }).catch((error: unknown) => {
      console.error(`[rainbow-file-storage] fiche ${fileId} non supprimée :`, error);
    });
  }
}
