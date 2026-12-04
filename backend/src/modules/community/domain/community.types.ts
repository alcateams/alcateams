export type CommunityRole = "MODERATOR" | "MEMBER";

/** `GENERAL` is the community-wide channel (one per community), `THEMATIC` a regular sub-group. */
export type SubGroupKind = "GENERAL" | "THEMATIC";

export interface SubGroupProps {
  id: string;
  name: string;
  theme: string;
  kind: SubGroupKind;
  rainbowBubbleId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface CommunityProps {
  id: string;
  name: string;
  description: string;
  isPrivate: boolean;
  subGroups: SubGroupProps[];
  createdAt: Date;
  updatedAt: Date;
}

/** A community's recent activity, shown to users before they join it. */
export interface CommunityActivityStats {
  memberCount: number;
  /** Distinct authors over the activity window who are still members (never above `memberCount`). */
  activeMemberCount: number;
  /** Messages over the activity window. */
  messageCount: number;
  /** Most recent message, whatever its age; `null` when the community has never had one. */
  lastMessageAt: Date | null;
}

export interface CreateSubGroupProps {
  name: string;
  theme: string;
  kind: SubGroupKind;
  rainbowBubbleId: string;
}

export interface CreateCommunityProps {
  name: string;
  description: string;
  isPrivate?: boolean;
  subGroups: CreateSubGroupProps[];
}
