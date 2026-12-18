import type { Community } from "../domain/community.entity";
import type {
  CommunityMemberDetails,
  CommunityRole,
  CreateSubGroupProps,
  MemberActivity,
} from "../domain/community.types";

/** A community the user belongs to, paired with the role the user holds in it. */
export interface CommunityWithRole {
  community: Community;
  myRole: CommunityRole;
}

export interface CommunityRepositoryPort {
  /** Persists the community together with its sub-groups and the creator as a moderator. */
  save(community: Community, creatorId: string): Promise<Community>;
  findByName(name: string): Promise<Community | null>;
  findById(id: string): Promise<Community | null>;
  /** Updates whether a community is private or public. */
  updateVisibility(communityId: string, isPrivate: boolean): Promise<void>;
  listForUser(userId: string): Promise<Community[]>;
  /** Lists the user's communities together with the role the user holds in each one. */
  listForUserWithRole(userId: string): Promise<CommunityWithRole[]>;
  /**
   * One page of the communities whose name or description matches the term (a blank term
   * matches all): those the user has not joined come first, each group sorted by name.
   */
  search(term: string, userId: string, offset: number, limit: number): Promise<Community[]>;
  /** Adds the user as a member of the community. Throws `AlreadyMemberError` if already a member. */
  addMember(communityId: string, userId: string): Promise<void>;
  /** Returns the role the user holds in the community, or `null` if they are not a member. */
  findMemberRole(communityId: string, userId: string): Promise<CommunityRole | null>;
  listMemberIds(communityId: string): Promise<string[]>;
  /** Lists every member of the community with their public identity (moderator-only data). */
  listMembers(communityId: string): Promise<CommunityMemberDetails[]>;
  /** Returns one member's public identity + role, or `null` if they are not a member. */
  findMemberDetails(communityId: string, userId: string): Promise<CommunityMemberDetails | null>;
  /** Message activity of one member inside the community (US-032 profile). */
  getMemberActivity(communityId: string, userId: string): Promise<MemberActivity>;
  /** Counts the warnings a member has received in the community. */
  countWarnings(communityId: string, userId: string): Promise<number>;
  /**
   * Atomically records a warning against the member and creates the matching `WARNING`
   * notification, so a warned member is always notified (US-032).
   */
  warnMember(communityId: string, userId: string, issuedById: string): Promise<void>;
  /** Counts how many members hold the `MODERATOR` role in the community. */
  countModerators(communityId: string): Promise<number>;
  /** Member count of each given community; a community without members is absent from the map. */
  countMembers(communityIds: string[]): Promise<Map<string, number>>;
  /** Removes the user from the community. Throws `NotCommunityMemberError` if not a member. */
  removeMember(communityId: string, userId: string): Promise<void>;
  /**
   * Atomically removes the member (and their sub-group memberships) and creates the matching
   * `EXCLUDED` notification (US-033). Throws `MemberNotFoundError` if not a member.
   */
  excludeMemberAndNotify(communityId: string, targetUserId: string): Promise<void>;
  /**
   * Atomically updates the member's role and creates the matching `ROLE_CHANGED` notification,
   * so a member is never left without the notification for a role change that did happen.
   */
  changeRoleAndNotify(
    communityId: string,
    targetUserId: string,
    newRole: CommunityRole,
  ): Promise<void>;
  /**
   * Adds a sub-group to an existing community. Throws `GeneralChannelAlreadyExistsError` if a
   * concurrent request already created the community's general channel.
   */
  addSubGroup(communityId: string, subGroup: CreateSubGroupProps): Promise<Community>;
  /** Throws `AlreadySubGroupMemberError` if the user already joined the sub-group. */
  addSubGroupMember(subGroupId: string, userId: string): Promise<void>;
  isSubGroupMember(subGroupId: string, userId: string): Promise<boolean>;
  /** Ids of the community's sub-groups the user has joined. */
  listJoinedSubGroupIds(communityId: string, userId: string): Promise<string[]>;
  /** Ids of every sub-group the user has joined, across all communities. */
  listJoinedSubGroupIdsForUser(userId: string): Promise<string[]>;
}
