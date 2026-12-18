import { z } from "zod";
import { ACTIVITY_PERIODS } from "../../domain/community-activity";

export const getCommunityActivityDto = z.object({
  period: z.enum(ACTIVITY_PERIODS).default("30d"),
});
