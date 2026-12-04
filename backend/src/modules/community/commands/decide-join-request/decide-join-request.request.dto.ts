import { z } from "zod";

export const decideJoinRequestDto = z.object({
  status: z.enum(["ACCEPTED", "REJECTED"]),
});

export type DecideJoinRequestRequest = z.infer<typeof decideJoinRequestDto>;
