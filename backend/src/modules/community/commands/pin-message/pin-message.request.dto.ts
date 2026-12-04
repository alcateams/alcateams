import { z } from "zod";
import { MAX_TAG_LENGTH, MAX_TAGS, normalizeTags } from "../../domain/message.types";

export const pinMessageDto = z.object({
  /** Replaces the message's tags; omitted, they are kept. */
  tags: z
    .array(z.string().max(100))
    .max(20)
    .transform(normalizeTags)
    .refine((tags) => tags.length <= MAX_TAGS, `${MAX_TAGS} tags au maximum`)
    .refine(
      (tags) => tags.every((tag) => tag.length <= MAX_TAG_LENGTH),
      `Un tag fait ${MAX_TAG_LENGTH} caractères au maximum`,
    )
    .optional(),
});

export type PinMessageRequest = z.infer<typeof pinMessageDto>;
