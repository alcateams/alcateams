import { z } from "zod";
import { ATTACHMENT_CATEGORIES } from "../../domain/attachment-category";

export const searchFilesDto = z
  .object({
    /** Optional: an empty query lists the most recent files. */
    q: z.string().trim().max(200).default(""),
    /** Restricts the search to one community; all of the caller's communities otherwise. */
    communityId: z.string().min(1).optional(),
    /** Restricts the search to one channel of `communityId`. */
    subGroupId: z.string().min(1).optional(),
    type: z.enum(ATTACHMENT_CATEGORIES).optional(),
    sort: z.enum(["relevance", "recent"]).default("relevance"),
    limit: z.coerce.number().int().min(1).max(50).default(20),
    offset: z.coerce.number().int().min(0).max(1000).default(0),
  })
  .refine((query) => !query.subGroupId || query.communityId, {
    message: "subGroupId requiert communityId",
    path: ["subGroupId"],
  });

export type SearchFilesRequest = z.infer<typeof searchFilesDto>;
