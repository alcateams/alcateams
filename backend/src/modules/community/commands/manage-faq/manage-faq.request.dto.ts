import { z } from "zod";
import { MAX_ANSWER_LENGTH, MAX_QUESTION_LENGTH } from "../../domain/faq.types";

export const faqEntryDto = z.object({
  question: z.string().trim().min(1, "La question est requise").max(MAX_QUESTION_LENGTH),
  answer: z.string().trim().min(1, "La réponse est requise").max(MAX_ANSWER_LENGTH),
});

export type FaqEntryRequest = z.infer<typeof faqEntryDto>;
