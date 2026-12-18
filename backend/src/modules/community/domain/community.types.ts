export type CommunityRole = "MODERATOR" | "COMODERATOR" | "MEMBER";

/** All assignable roles, used to validate an incoming role and to iterate over them. */
export const COMMUNITY_ROLES: readonly CommunityRole[] = ["MODERATOR", "COMODERATOR", "MEMBER"];

/** Roles that grant moderation rights (seeing the member list, managing roles). */
export const MODERATION_ROLES: readonly CommunityRole[] = ["MODERATOR", "COMODERATOR"];

/** A community member enriched with the user's public identity, exposed only to moderators. */
export interface CommunityMemberDetails {
  userId: string;
  email: string;
  pseudo: string;
  role: CommunityRole;
  joinedAt: Date;
}

/** A member's activity inside one community, shown in the member profile (US-032). */
export interface MemberActivity {
  /** Messages the member posted across the community's sub-groups. */
  messageCount: number;
  /** The member's most recent message, or `null` if they never posted. */
  lastMessageAt: Date | null;
}

/** Full member history for the moderator-only profile view (US-032). */
export interface CommunityMemberProfile extends CommunityMemberDetails {
  messageCount: number;
  lastMessageAt: Date | null;
  warningCount: number;
}

/** `GENERAL` is the community-wide channel (one per community), `THEMATIC` a regular sub-group. */
export type SubGroupKind = "GENERAL" | "THEMATIC";

export interface SubGroupProps {
  id: string;
  name: string;
  theme: string;
  themeId: string | null;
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
  themeId: string | null;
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
  themeId?: string | null;
  kind: SubGroupKind;
  rainbowBubbleId: string;
}

export interface CreateCommunityProps {
  name: string;
  description: string;
  isPrivate?: boolean;
  themeId?: string | null;
  subGroups: CreateSubGroupProps[];
}
