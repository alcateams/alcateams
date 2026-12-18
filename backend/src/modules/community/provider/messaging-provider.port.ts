/** A file already stored with the provider and shared with the bubble (US-053). */
export interface OutgoingAttachment {
  /** The provider's id of the stored file. */
  fileId: string;
  name: string;
  mimeType: string;
  /** In bytes. */
  size: number;
}

export interface OutgoingMessage {
  bubbleId: string;
  /** May be empty when the message only carries an attachment. */
  text: string;
  attachment?: OutgoingAttachment;
}

/** Delivers messages to the Rainbow bubble backing a sub-group, on behalf of their author. */
export interface MessagingProviderPort {
  /** Sends the message as the user the token belongs to. Returns the provider's message id. */
  sendMessage(userToken: string, userId: string, message: OutgoingMessage): Promise<string>;
}
