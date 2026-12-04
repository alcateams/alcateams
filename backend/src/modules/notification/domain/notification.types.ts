import type { CommunityRole } from "../../community/domain/community.types";

export type NotificationType = "ROLE_CHANGED" | "WARNING";

/** A notification addressed to a user, enriched with the community name for display. */
export interface NotificationDetails {
  id: string;
  type: NotificationType;
  communityId: string;
  communityName: string;
  /** Set only for `ROLE_CHANGED`; `null` for `WARNING`. */
  role: CommunityRole | null;
  read: boolean;
  createdAt: Date;
}
