export interface ImageUpload {
  /** The bubble whose members may see the file. */
  bubbleId: string;
  fileName: string;
  extension: string;
  data: Uint8Array;
}

/** Stores the images shared in sub-groups (US-054) in the provider's file storage. */
export interface FileStoragePort {
  /** Stores the file as the user the token belongs to, shared with the bubble. Returns its id. */
  upload(userToken: string, file: ImageUpload): Promise<string>;
  /** Reads a stored file back, as a user allowed to see it (e.g. a member of its bubble). */
  download(token: string, fileId: string): Promise<Uint8Array>;
}
