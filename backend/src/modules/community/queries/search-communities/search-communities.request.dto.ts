import { z } from "zod";

export const searchCommunitiesDto = z.object({
  q: z.string().max(100).default(""),
  /** Zero-based page index, `SEARCH_PAGE_SIZE` communities per page. */
  page: z.coerce.number().int().min(0).max(1000).default(0),
});
