import type { CommunityRole } from "../../community/domain/community.types";

export type NotificationType =
  | "ROLE_CHANGED"
  | "JOIN_REQUEST_RECEIVED"
  | "JOIN_REQUEST_ACCEPTED"
  | "JOIN_REQUEST_REJECTED";

/** A notification addressed to a user, enriched with the community name for display. */
export interface NotificationDetails {
  id: string;
  type: NotificationType;
  communityId: string;
  communityName: string;
  /** The new role, for `ROLE_CHANGED` only. */
  role: CommunityRole | null;
  read: boolean;
  createdAt: Date;
}
