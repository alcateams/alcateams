import { z } from "zod";
import { ACTIVITY_PERIODS } from "../../domain/community-activity";

// A member's activity is read over the year by default (the profile's histogram opens on 12m).
export const getMemberActivityDto = z.object({
  period: z.enum(ACTIVITY_PERIODS).default("12m"),
});
