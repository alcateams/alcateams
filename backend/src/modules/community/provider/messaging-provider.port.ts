/** A file already in the provider's storage, attached to the message (US-054). */
export interface OutgoingAttachment {
  fileId: string;
  fileName: string;
  mimeType: string;
  size: number;
}

export interface OutgoingMessage {
  bubbleId: string;
  text: string;
  attachment?: OutgoingAttachment;
}

/** Delivers messages to the Rainbow bubble backing a sub-group, on behalf of their author. */
export interface MessagingProviderPort {
  /** Sends the message as the user the token belongs to. Returns the provider's message id. */
  sendMessage(userToken: string, userId: string, message: OutgoingMessage): Promise<string>;
}
