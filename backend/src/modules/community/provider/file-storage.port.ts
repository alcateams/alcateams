/** A file received from a member, ready to be stored. */
export interface IncomingFile {
  name: string;
  mimeType: string;
  /** In bytes. */
  size: number;
  content: Buffer;
}

/** Stores the files attached to messages (US-053), shared with the bubble of their channel. */
export interface FileStoragePort {
  /**
   * Stores the file as the user the token belongs to and shares it with the bubble, so every
   * member of the bubble can read it. Returns the stored file's id.
   */
  uploadToBubble(userToken: string, bubbleId: string, file: IncomingFile): Promise<string>;
  /** Reads a stored file's content; `size` (in bytes) lets large files be read in parts. */
  download(token: string, fileId: string, size: number): Promise<Buffer>;
  /** Deletes a stored file, e.g. when the message it was attached to could not be saved. */
  remove(userToken: string, fileId: string): Promise<void>;
}
