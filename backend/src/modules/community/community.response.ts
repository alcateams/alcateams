import type { Community } from "./domain/community.entity";
import type { FaqEntryProps } from "./domain/faq.types";
import type {
  CommunityMemberDetails,
  CommunityMemberProfile,
  CommunityRole,
  SubGroupKind,
  SubGroupProps,
} from "./domain/community.types";
import type { JoinRequestDetails } from "./domain/join-request.types";
import type { MessageProps, MessageTag, TagSource } from "./domain/message.types";
import type { SnippetPart } from "./provider/message-search.port";
import type { KnowledgeEntry } from "./queries/list-knowledge/list-knowledge.use-case";
import type { MyCommunity } from "./queries/list-my-communities/list-my-communities.use-case";
import type { CommunitySearchResult } from "./queries/search-communities/search-communities.use-case";
import type { MessageSearchPage } from "./queries/search-messages/search-messages.use-case";

export interface SubGroupResponse {
  id: string;
  name: string;
  theme: string;
  kind: SubGroupKind;
}

export interface CommunityResponse {
  id: string;
  name: string;
  description: string;
  isPrivate: boolean;
  subGroups: SubGroupResponse[];
}

export interface CommunityWithRoleResponse extends CommunityResponse {
  myRole: CommunityRole;
  /** Pending join requests, only counted for the communities the caller moderates. */
  pendingJoinRequestCount: number;
}

export interface CommunityMemberResponse {
  userId: string;
  email: string;
  pseudo: string;
  role: CommunityRole;
  joinedAt: string;
}

export interface CommunityMemberProfileResponse extends CommunityMemberResponse {
  messageCount: number;
  lastMessageAt: string | null;
  warningCount: number;
}

export interface CommunityDetailsResponse extends CommunityResponse {
  subGroups: (SubGroupResponse & { joined: boolean })[];
  /** The caller's role in the community. */
  role: CommunityRole;
  memberCount: number;
}

export interface CommunityActivityStatsResponse {
  memberCount: number;
  activeMemberCount: number;
  messageCount: number;
  lastMessageAt: string | null;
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

export interface MessageResponse {
  id: string;
  text: string;
  author: { id: string; pseudo: string };
  createdAt: string;
  pinnedAt: string | null;
  tags: MessageTag[];
  /** The shared image's details; its content is at `GET …/messages/:messageId/image`. */
  image: { fileName: string; mimeType: string; size: number } | null;
}

export interface KnowledgeEntryResponse extends MessageResponse {
  subGroup: { id: string; name: string };
}

export function toSubGroupResponse(subGroup: SubGroupProps): SubGroupResponse {
  return { id: subGroup.id, name: subGroup.name, theme: subGroup.theme, kind: subGroup.kind };
}

/** Maps a domain community to the shape exposed over the HTTP API (no internal fields leaked). */
export function toCommunityResponse(community: Community): CommunityResponse {
  return {
    id: community.id,
    name: community.name,
    description: community.description,
    isPrivate: community.isPrivate,
    subGroups: community.subGroups.map(toSubGroupResponse),
  };
}

/** Maps a community the caller belongs to, exposing the role the caller holds in it. */
export function toCommunityWithRoleResponse(entry: MyCommunity): CommunityWithRoleResponse {
  return {
    ...toCommunityResponse(entry.community),
    myRole: entry.myRole,
    pendingJoinRequestCount: entry.pendingJoinRequestCount,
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

/** Maps a member's full profile (identity + activity + warnings) for the moderator view. */
export function toCommunityMemberProfileResponse(
  profile: CommunityMemberProfile,
): CommunityMemberProfileResponse {
  return {
    ...toCommunityMemberResponse(profile),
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
): CommunityDetailsResponse {
  return {
    ...toCommunityResponse(community),
    subGroups: community.subGroups.map((subGroup) => ({
      ...toSubGroupResponse(subGroup),
      joined: joinedSubGroupIds.includes(subGroup.id),
    })),
    role,
    memberCount,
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
    stats: {
      memberCount: stats.memberCount,
      activeMemberCount: stats.activeMemberCount,
      messageCount: stats.messageCount,
      lastMessageAt: stats.lastMessageAt?.toISOString() ?? null,
    },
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
    // The Rainbow file id stays internal: clients load the image through our API.
    image: message.image && {
      fileName: message.image.fileName,
      mimeType: message.image.mimeType,
      size: message.image.size,
    },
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
