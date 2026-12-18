import { z } from "zod";

// The text may be empty when a file is attached (US-053); the controller rejects a message with
// neither. Multipart bodies carry fields as strings, so this applies to them unchanged.
export const sendMessageDto = z.object({
  text: z.string().trim().max(4000).default(""),
});

export type SendMessageRequest = z.infer<typeof sendMessageDto>;
