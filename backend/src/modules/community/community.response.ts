import type { Community } from "./domain/community.entity";
import type { FaqEntryProps } from "./domain/faq.types";
import { findTheme } from "./domain/themes";
import type {
  CommunityActivityStats,
  CommunityMemberDetails,
  CommunityMemberProfile,
  CommunityRole,
  SubGroupKind,
  SubGroupProps,
} from "./domain/community.types";
import type { JoinRequestDetails } from "./domain/join-request.types";
import type { MessageProps, MessageTag, TagSource } from "./domain/message.types";
import type { AttachmentCategory } from "./domain/attachment-category";
import type { SnippetPart } from "./provider/message-search.port";
import type { KnowledgeEntry } from "./queries/list-knowledge/list-knowledge.use-case";
import type { MyCommunity } from "./queries/list-my-communities/list-my-communities.use-case";
import type { CommunitySearchResult } from "./queries/search-communities/search-communities.use-case";
import type { FileSearchPage } from "./queries/search-files/search-files.use-case";
import type { MessageSearchPage } from "./queries/search-messages/search-messages.use-case";

export interface SubGroupResponse {
  id: string;
  name: string;
  theme: string;
  /** Category assigned automatically from `THEMES`; `null` when unclassified. */
  category: ThemeResponse | null;
  kind: SubGroupKind;
}

export interface ThemeResponse {
  id: string;
  label: string;
}

export interface CommunityResponse {
  id: string;
  name: string;
  description: string;
  isPrivate: boolean;
  category: ThemeResponse | null;
  subGroups: SubGroupResponse[];
}

export interface CommunityWithRoleResponse extends CommunityResponse {
  myRole: CommunityRole;
  /** Pending join requests, only counted for the communities the caller moderates. */
  pendingJoinRequestCount: number;
  subGroups: (SubGroupResponse & { joined: boolean })[];
  stats: CommunityActivityStatsResponse;
}

export interface CommunityMemberResponse {
  userId: string;
  email: string;
  pseudo: string;
  role: CommunityRole;
  joinedAt: string;
}

/** `email` and `warningCount` are `null` unless the viewer moderates the community. */
export interface CommunityMemberProfileResponse extends Omit<CommunityMemberResponse, "email"> {
  email: string | null;
  messageCount: number;
  lastMessageAt: string | null;
  warningCount: number | null;
}

export interface CommunityActivityStatsResponse {
  memberCount: number;
  activeMemberCount: number;
  messageCount: number;
  lastMessageAt: string | null;
}

export interface CommunityDetailsResponse extends CommunityResponse {
  subGroups: (SubGroupResponse & { joined: boolean })[];
  /** The caller's role in the community. */
  role: CommunityRole;
  memberCount: number;
  stats: CommunityActivityStatsResponse;
}

export interface CommunitySearchResultResponse extends CommunityResponse {
  stats: CommunityActivityStatsResponse;
  /** Whether the caller already asked to join this (private) community and awaits a decision. */
  hasPendingJoinRequest: boolean;
}

export interface JoinRequestResponse {
  userId: string;
  email: string;
  pseudo: string;
  requestedAt: string;
}

/** A message's attached file; downloaded through the message's `/attachment` route. */
export interface AttachmentResponse {
  name: string;
  /** In bytes. */
  size: number;
  mimeType: string;
}

export interface MessageResponse {
  id: string;
  text: string;
  author: { id: string; pseudo: string };
  createdAt: string;
  pinnedAt: string | null;
  tags: MessageTag[];
  attachment: AttachmentResponse | null;
}

export interface KnowledgeEntryResponse extends MessageResponse {
  subGroup: { id: string; name: string };
}

export function toSubGroupResponse(subGroup: SubGroupProps): SubGroupResponse {
  return {
    id: subGroup.id,
    name: subGroup.name,
    theme: subGroup.theme,
    category: findTheme(subGroup.themeId),
    kind: subGroup.kind,
  };
}

/** Maps a domain community to the shape exposed over the HTTP API (no internal fields leaked). */
export function toCommunityResponse(community: Community): CommunityResponse {
  return {
    id: community.id,
    name: community.name,
    description: community.description,
    isPrivate: community.isPrivate,
    category: findTheme(community.themeId),
    subGroups: community.subGroups.map(toSubGroupResponse),
  };
}

export function toCommunityActivityStatsResponse(
  stats: CommunityActivityStats,
): CommunityActivityStatsResponse {
  return {
    memberCount: stats.memberCount,
    activeMemberCount: stats.activeMemberCount,
    messageCount: stats.messageCount,
    lastMessageAt: stats.lastMessageAt?.toISOString() ?? null,
  };
}

/** Maps a community the caller belongs to, exposing the role the caller holds in it. */
export function toCommunityWithRoleResponse(entry: MyCommunity): CommunityWithRoleResponse {
  return {
    ...toCommunityResponse(entry.community),
    subGroups: entry.community.subGroups.map((subGroup) => ({
      ...toSubGroupResponse(subGroup),
      joined: entry.joinedSubGroupIds.includes(subGroup.id),
    })),
    myRole: entry.myRole,
    pendingJoinRequestCount: entry.pendingJoinRequestCount,
    stats: toCommunityActivityStatsResponse(entry.stats),
  };
}

/** Maps a community member to the shape exposed to moderators over the HTTP API. */
export function toCommunityMemberResponse(member: CommunityMemberDetails): CommunityMemberResponse {
  return {
    userId: member.userId,
    email: member.email,
    pseudo: member.pseudo,
    role: member.role,
    joinedAt: member.joinedAt.toISOString(),
  };
}

/** Maps a member's profile (identity + activity, + email and warnings for a moderator viewer). */
export function toCommunityMemberProfileResponse(
  profile: CommunityMemberProfile,
): CommunityMemberProfileResponse {
  return {
    userId: profile.userId,
    email: profile.email,
    pseudo: profile.pseudo,
    role: profile.role,
    joinedAt: profile.joinedAt.toISOString(),
    messageCount: profile.messageCount,
    lastMessageAt: profile.lastMessageAt?.toISOString() ?? null,
    warningCount: profile.warningCount,
  };
}

export function toCommunityDetailsResponse(
  community: Community,
  role: CommunityRole,
  joinedSubGroupIds: string[],
  memberCount: number,
  stats: CommunityActivityStats,
): CommunityDetailsResponse {
  return {
    ...toCommunityResponse(community),
    subGroups: community.subGroups.map((subGroup) => ({
      ...toSubGroupResponse(subGroup),
      joined: joinedSubGroupIds.includes(subGroup.id),
    })),
    role,
    memberCount,
    stats: toCommunityActivityStatsResponse(stats),
  };
}

export function toCommunitySearchResultResponse({
  community,
  stats,
  hasPendingJoinRequest,
}: CommunitySearchResult): CommunitySearchResultResponse {
  return {
    ...toCommunityResponse(community),
    hasPendingJoinRequest,
    stats: toCommunityActivityStatsResponse(stats),
  };
}

/** Maps a pending join request to the shape exposed to moderators over the HTTP API. */
export function toJoinRequestResponse(request: JoinRequestDetails): JoinRequestResponse {
  return {
    userId: request.userId,
    email: request.email,
    pseudo: request.pseudo,
    requestedAt: request.requestedAt.toISOString(),
  };
}

export function toMessageResponse(message: MessageProps): MessageResponse {
  return {
    id: message.id,
    text: message.text,
    author: { id: message.authorId, pseudo: message.authorPseudo },
    createdAt: message.createdAt.toISOString(),
    pinnedAt: message.pinnedAt?.toISOString() ?? null,
    tags: message.tags,
    // The Rainbow file id stays server-side: clients go through the `/attachment` route.
    attachment: message.attachment
      ? {
          name: message.attachment.name,
          size: message.attachment.size,
          mimeType: message.attachment.mimeType,
        }
      : null,
  };
}

export function toKnowledgeEntryResponse(entry: KnowledgeEntry): KnowledgeEntryResponse {
  return {
    ...toMessageResponse(entry),
    subGroup: { id: entry.subGroupId, name: entry.subGroupName },
  };
}

export interface FaqEntryResponse {
  id: string;
  question: string;
  answer: string;
  source: TagSource;
  createdAt: string;
  updatedAt: string;
}

export function toFaqEntryResponse(entry: FaqEntryProps): FaqEntryResponse {
  return {
    id: entry.id,
    question: entry.question,
    answer: entry.answer,
    source: entry.source,
    createdAt: entry.createdAt.toISOString(),
    updatedAt: entry.updatedAt.toISOString(),
  };
}

export interface MessageSearchResultResponse {
  id: string;
  snippet: SnippetPart[];
  author: { id: string; pseudo: string };
  community: { id: string; name: string };
  subGroup: { id: string; name: string };
  createdAt: string;
  pinned: boolean;
}

export interface FaqSearchResultResponse {
  id: string;
  community: { id: string; name: string };
  question: SnippetPart[];
  answer: SnippetPart[];
}

export interface MessageSearchPageResponse {
  faq: FaqSearchResultResponse[];
  results: MessageSearchResultResponse[];
  total: number;
  nextOffset: number | null;
}

export function toMessageSearchPageResponse(page: MessageSearchPage): MessageSearchPageResponse {
  return {
    faq: page.faq.map((entry) => ({
      id: entry.id,
      community: { id: entry.communityId, name: entry.communityName },
      question: entry.question,
      answer: entry.answer,
    })),
    results: page.results.map((result) => ({
      id: result.id,
      snippet: result.snippet,
      author: { id: result.authorId, pseudo: result.authorPseudo },
      community: { id: result.communityId, name: result.communityName },
      subGroup: { id: result.subGroupId, name: result.subGroupName },
      createdAt: result.createdAt.toISOString(),
      pinned: result.pinned,
    })),
    total: page.total,
    nextOffset: page.nextOffset,
  };
}

export interface FileSearchResultResponse {
  id: string;
  file: { name: SnippetPart[]; mimeType: string; size: number; category: AttachmentCategory };
  author: { id: string; pseudo: string };
  community: { id: string; name: string };
  subGroup: { id: string; name: string };
  createdAt: string;
}

export interface FileSearchPageResponse {
  results: FileSearchResultResponse[];
  total: number;
  nextOffset: number | null;
}

export function toFileSearchPageResponse(page: FileSearchPage): FileSearchPageResponse {
  return {
    results: page.results.map((result) => ({
      id: result.id,
      file: result.attachment,
      author: { id: result.authorId, pseudo: result.authorPseudo },
      community: { id: result.communityId, name: result.communityName },
      subGroup: { id: result.subGroupId, name: result.subGroupName },
      createdAt: result.createdAt.toISOString(),
    })),
    total: page.total,
    nextOffset: page.nextOffset,
  };
}
