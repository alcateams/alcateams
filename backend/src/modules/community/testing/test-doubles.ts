import { vi } from "vitest";
import type { AdminSessionPort } from "../../auth/admin-session.port";
import { Community } from "../domain/community.entity";
import type { FaqEntryProps } from "../domain/faq.types";
import type { MessageProps } from "../domain/message.types";
import type { CommunityRepositoryPort } from "../database/community.repository.port";
import type { FaqRepositoryPort } from "../database/faq.repository.port";
import type { JoinRequestRepositoryPort } from "../database/join-request.repository.port";
import type { MessageRepositoryPort } from "../database/message.repository.port";
import type { CommunityProviderPort } from "../provider/community-provider.port";
import type { FaqIndexerPort } from "../provider/faq-indexer.port";
import type { ThemeClassifierPort } from "../provider/theme-classifier.port";
import type { FileStoragePort } from "../provider/file-storage.port";
import type { FaqSearchPort } from "../provider/faq-search.port";
import type { MessageIndexerPort } from "../provider/message-indexer.port";
import type { FileSearchPort } from "../provider/file-search.port";
import type { MessageSearchPort } from "../provider/message-search.port";
import type { MessagingProviderPort } from "../provider/messaging-provider.port";

export const ADMIN = { token: "admin-token", userId: "admin" };

export const makeAdminSession = () =>
  ({ getAdminSession: vi.fn(async () => ADMIN) }) satisfies AdminSessionPort;

export const makeCommunityProvider = () => {
  let counter = 0;
  return {
    createBubble: vi.fn<CommunityProviderPort["createBubble"]>(async () => `bubble-${++counter}`),
    deleteBubble: vi.fn<CommunityProviderPort["deleteBubble"]>(async () => {}),
    addMember: vi.fn<CommunityProviderPort["addMember"]>(async () => {}),
    removeMember: vi.fn<CommunityProviderPort["removeMember"]>(async () => {}),
  } satisfies CommunityProviderPort;
};

export const makeCommunityRepository = () =>
  ({
    save: vi.fn(async (community: Community) => community),
    findByName: vi.fn<CommunityRepositoryPort["findByName"]>(async () => null),
    findById: vi.fn<CommunityRepositoryPort["findById"]>(async () => null),
    updateVisibility: vi.fn<CommunityRepositoryPort["updateVisibility"]>(async () => {}),
    listForUser: vi.fn<CommunityRepositoryPort["listForUser"]>(async () => []),
    listForUserWithRole: vi.fn<CommunityRepositoryPort["listForUserWithRole"]>(async () => []),
    search: vi.fn<CommunityRepositoryPort["search"]>(async () => []),
    addMember: vi.fn(async () => {}),
    findMemberRole: vi.fn<CommunityRepositoryPort["findMemberRole"]>(async () => "MEMBER"),
    listMemberIds: vi.fn<CommunityRepositoryPort["listMemberIds"]>(async () => []),
    listMembers: vi.fn<CommunityRepositoryPort["listMembers"]>(async () => []),
    findMemberDetails: vi.fn<CommunityRepositoryPort["findMemberDetails"]>(async () => null),
    getMemberActivity: vi.fn<CommunityRepositoryPort["getMemberActivity"]>(async () => ({
      messageCount: 0,
      lastMessageAt: null,
    })),
    countWarnings: vi.fn<CommunityRepositoryPort["countWarnings"]>(async () => 0),
    warnMember: vi.fn<CommunityRepositoryPort["warnMember"]>(async () => {}),
    countModerators: vi.fn<CommunityRepositoryPort["countModerators"]>(async () => 1),
    countMembers: vi.fn<CommunityRepositoryPort["countMembers"]>(async () => new Map()),
    removeMember: vi.fn<CommunityRepositoryPort["removeMember"]>(async () => {}),
    excludeMemberAndNotify: vi.fn<CommunityRepositoryPort["excludeMemberAndNotify"]>(
      async () => {},
    ),
    changeRoleAndNotify: vi.fn<CommunityRepositoryPort["changeRoleAndNotify"]>(async () => {}),
    addSubGroup: vi.fn<CommunityRepositoryPort["addSubGroup"]>(),
    addSubGroupMember: vi.fn<CommunityRepositoryPort["addSubGroupMember"]>(async () => {}),
    isSubGroupMember: vi.fn<CommunityRepositoryPort["isSubGroupMember"]>(async () => true),
    listJoinedSubGroupIds: vi.fn<CommunityRepositoryPort["listJoinedSubGroupIds"]>(async () => []),
    listJoinedSubGroupIdsForUser: vi.fn<CommunityRepositoryPort["listJoinedSubGroupIdsForUser"]>(
      async () => [],
    ),
  }) satisfies CommunityRepositoryPort;

export const makeJoinRequestRepository = () =>
  ({
    createAndNotifyModerators: vi.fn<JoinRequestRepositoryPort["createAndNotifyModerators"]>(
      async () => {},
    ),
    listPending: vi.fn<JoinRequestRepositoryPort["listPending"]>(async () => []),
    findPendingCommunityIds: vi.fn<JoinRequestRepositoryPort["findPendingCommunityIds"]>(
      async () => new Set(),
    ),
    countPending: vi.fn<JoinRequestRepositoryPort["countPending"]>(async () => new Map()),
    decideAndNotify: vi.fn<JoinRequestRepositoryPort["decideAndNotify"]>(async () => {}),
  }) satisfies JoinRequestRepositoryPort;

export const makeMessage = (overrides: Partial<MessageProps> = {}): MessageProps => ({
  id: "message-1",
  subGroupId: "sub-1",
  authorId: "user-1",
  authorPseudo: "alice",
  text: "Bonjour",
  attachment: null,
  rainbowSyncStatus: "PENDING",
  createdAt: new Date("2026-10-23T10:00:00Z"),
  pinnedAt: null,
  tags: [],
  ...overrides,
});

export const makeFileStorage = () =>
  ({
    uploadToBubble: vi.fn<FileStoragePort["uploadToBubble"]>(async () => "rainbow-file-1"),
    download: vi.fn<FileStoragePort["download"]>(async () => Buffer.from("contenu")),
    remove: vi.fn<FileStoragePort["remove"]>(async () => {}),
  }) satisfies FileStoragePort;

export const makeMessageRepository = () =>
  ({
    save: vi.fn<MessageRepositoryPort["save"]>(async (props) => makeMessage(props)),
    listBySubGroup: vi.fn<MessageRepositoryPort["listBySubGroup"]>(async () => ({
      messages: [],
      nextCursor: null,
    })),
    updateRainbowSync: vi.fn<MessageRepositoryPort["updateRainbowSync"]>(async () => {}),
    getActivity: vi.fn<MessageRepositoryPort["getActivity"]>(async () => new Map()),
    countByPeriod: vi.fn<MessageRepositoryPort["countByPeriod"]>(async () => new Map()),
    findById: vi.fn<MessageRepositoryPort["findById"]>(async (id) => makeMessage({ id })),
    setPinned: vi.fn<MessageRepositoryPort["setPinned"]>(async () => {}),
    replaceTags: vi.fn<MessageRepositoryPort["replaceTags"]>(async () => {}),
    listPinned: vi.fn<MessageRepositoryPort["listPinned"]>(async () => []),
  }) satisfies MessageRepositoryPort;

export const makeFaqEntry = (overrides: Partial<FaqEntryProps> = {}): FaqEntryProps => ({
  id: "faq-1",
  communityId: "community-1",
  question: "Comment roque-t-on ?",
  answer: "Le roi se déplace de deux cases vers la tour.",
  source: "USER",
  createdAt: new Date("2026-10-23T10:00:00Z"),
  updatedAt: new Date("2026-10-23T10:00:00Z"),
  ...overrides,
});

export const makeFaqRepository = () =>
  ({
    list: vi.fn<FaqRepositoryPort["list"]>(async () => []),
    create: vi.fn<FaqRepositoryPort["create"]>(async (communityId, content, source) =>
      makeFaqEntry({ communityId, ...content, source }),
    ),
    update: vi.fn<FaqRepositoryPort["update"]>(async (communityId, id, content, source) =>
      makeFaqEntry({ id, communityId, ...content, source }),
    ),
    delete: vi.fn<FaqRepositoryPort["delete"]>(async () => true),
  }) satisfies FaqRepositoryPort;

export const makeMessagingProvider = () =>
  ({
    sendMessage: vi.fn<MessagingProviderPort["sendMessage"]>(async () => "rainbow-message-1"),
  }) satisfies MessagingProviderPort;

export const makeMessageIndexer = () =>
  ({ index: vi.fn<MessageIndexerPort["index"]>(async () => {}) }) satisfies MessageIndexerPort;

export const makeMessageSearch = () =>
  ({
    search: vi.fn<MessageSearchPort["search"]>(async () => ({ hits: [], total: 0 })),
  }) satisfies MessageSearchPort;

export const makeFileSearch = () =>
  ({
    search: vi.fn<FileSearchPort["search"]>(async () => ({ hits: [], total: 0 })),
  }) satisfies FileSearchPort;

const AT = new Date("2026-10-01T00:00:00Z");

export const makeCommunity = ({
  withGeneral = true,
  id = "community-1",
  name = "Chess club",
  isPrivate = false,
} = {}) =>
  new Community({
    id,
    name,
    description: "All about chess",
    isPrivate,
    themeId: null,
    subGroups: [
      ...(withGeneral
        ? [{ id: "general", name: "Général", theme: "x", kind: "GENERAL" as const }]
        : []),
      { id: "sub-1", name: "Openings", theme: "Theory", kind: "THEMATIC" as const },
    ].map((subGroup) => ({
      ...subGroup,
      rainbowBubbleId: `bubble-${subGroup.id}`,
      themeId: null,
      createdAt: AT,
      updatedAt: AT,
    })),
    createdAt: AT,
    updatedAt: AT,
  });

export const makeFaqIndexer = () =>
  ({
    index: vi.fn<FaqIndexerPort["index"]>(async () => {}),
    remove: vi.fn<FaqIndexerPort["remove"]>(async () => {}),
  }) satisfies FaqIndexerPort;

export const makeFaqSearch = () =>
  ({
    search: vi.fn<FaqSearchPort["search"]>(async () => []),
  }) satisfies FaqSearchPort;

/** Classifies every text as `themeId`, or leaves it unclassified with `null`. */
export const makeThemeClassifier = (themeId: string | null = null) =>
  ({
    classify: vi.fn<ThemeClassifierPort["classify"]>(async () => themeId),
  }) satisfies ThemeClassifierPort;
