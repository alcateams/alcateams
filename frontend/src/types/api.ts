export type User = {
  id: string
  email: string
  pseudo: string
  bio: string | null
  urls: string[]
  name: string | null
  /** Calendar date formatted as `YYYY-MM-DD`. */
  birthDate: string | null
  language: string | null
}

export type AuthResponse = {
  token: string
  user: User
}

/** `GENERAL` is the community-wide channel, `THEMATIC` a regular sub-group. */
export type SubGroupKind = 'GENERAL' | 'THEMATIC'

/** Category picked automatically by the backend from its fixed theme list. */
export type Theme = { id: string; label: string }

export type SubGroup = {
  id: string
  name: string
  theme: string
  category: Theme | null
  kind: SubGroupKind
}

export type CommunityRole = 'MODERATOR' | 'COMODERATOR' | 'MEMBER'

export type Community = {
  id: string
  name: string
  description: string
  isPrivate: boolean
  category: Theme | null
  subGroups: SubGroupDetails[]
  // Role the current user holds in this community, returned by `GET /communities/me`.
  myRole: CommunityRole
  // Requests to join awaiting a decision, returned by `GET /communities/me` (0 for a plain member).
  pendingJoinRequestCount: number
  // Recent activity, shown without having to open or join the community.
  stats: CommunityPreviewStats
}

/** A sub-group as seen by the current user; `joined` is always true for `GENERAL`. */
export type SubGroupDetails = SubGroup & { joined: boolean }

/** A community as returned by endpoints that don't tell which channels the user joined. */
export type CommunityWithoutJoined = Omit<Community, 'subGroups'> & {
  subGroups: SubGroup[]
}
export type CommunityMember = {
  userId: string
  email: string
  pseudo: string
  role: CommunityRole
  joinedAt: string
}

/** `email` and `warningCount` are null unless the viewer moderates the community. */
export type CommunityMemberProfile = Omit<CommunityMember, 'email'> & {
  email: string | null
  messageCount: number
  lastMessageAt: string | null
  warningCount: number | null
}

/** A user's pending request to join a private community, listed to its moderators. */
export type JoinRequest = {
  userId: string
  email: string
  pseudo: string
  requestedAt: string
}

export type JoinRequestDecision = 'ACCEPTED' | 'REJECTED'

export type NotificationType =
  | 'ROLE_CHANGED'
  | 'WARNING'
  | 'EXCLUDED'
  | 'JOIN_REQUEST_RECEIVED'
  | 'JOIN_REQUEST_ACCEPTED'
  | 'JOIN_REQUEST_REJECTED'

export type Notification = {
  id: string
  type: NotificationType
  communityId: string
  communityName: string
  /** The new role, for `ROLE_CHANGED` only; null otherwise. */
  role: CommunityRole | null
  read: boolean
  createdAt: string
}

/** A community's activity over the last 30 days, shown on its card, its page and before joining it. */
export type CommunityPreviewStats = {
  memberCount: number
  /** Distinct authors over the last 30 days. */
  activeMemberCount: number
  /** Messages over the last 30 days. */
  messageCount: number
  /** `null` when the community has never had a message. */
  lastMessageAt: string | null
}

/** Periods of the "statistiques avancées" histogram. */
export type ActivityPeriod = '30d' | '3m' | '12m'

/** Width of one histogram bar: a day for 30 days, a month for 3 or 12 months. */
export type ActivityGranularity = 'day' | 'month'

/** One histogram bar: `date` is `YYYY-MM-DD` for a day, `YYYY-MM` for a month. */
export type ActivityPoint = {
  date: string
  count: number
}

/** A community's message count over a period, one point per day or month, oldest first. */
export type CommunityActivityHistory = {
  period: ActivityPeriod
  granularity: ActivityGranularity
  points: ActivityPoint[]
  /** Sum of the points' counts. */
  total: number
}

export type CommunitySearchResult = CommunityWithoutJoined & {
  /** Whether the current user awaits a decision on their request to join it. */
  hasPendingJoinRequest: boolean
}

export type CommunityDetails = Omit<Community, 'subGroups'> & {
  subGroups: SubGroupDetails[]
  /** The current user's role in the community. */
  role: CommunityRole
  memberCount: number
}

/** Who set a tag: a member, or a model tagging messages automatically. */
export type TagSource = 'USER' | 'AI'

export type MessageTag = { name: string; source: TagSource }

/** A file attached to a message (US-053), downloaded through its message's `/attachment` route. */
export type MessageAttachment = {
  name: string
  /** In bytes. */
  size: number
  mimeType: string
}

export type Message = {
  id: string
  /** May be empty when the message only carries an attachment. */
  text: string
  author: { id: string; pseudo: string }
  createdAt: string
  /** Pinned messages make up the community's knowledge base. */
  pinnedAt: string | null
  tags: MessageTag[]
  attachment: MessageAttachment | null
}

/** A pinned message, as listed in the community's knowledge base. */
export type KnowledgeEntry = Message & {
  subGroup: { id: string; name: string }
}

/** A question/answer pair of a community's FAQ, written by its moderators (or a model). */
export type FaqEntry = {
  id: string
  question: string
  answer: string
  source: TagSource
  createdAt: string
  updatedAt: string
}

export type MessagePage = {
  /** Newest first. */
  messages: Message[]
  /** Pass as `before` to load older messages, `null` once the history is exhausted. */
  nextCursor: string | null
}

export type MessageSearchSort = 'relevance' | 'recent'

/** A run of a search excerpt, highlighted when it matches the query. */
export type SnippetPart = { text: string; highlighted: boolean }

export type MessageSearchResult = {
  id: string
  snippet: SnippetPart[]
  author: { id: string; pseudo: string }
  community: { id: string; name: string }
  subGroup: { id: string; name: string }
  createdAt: string
  /** Part of the community's knowledge base. */
  pinned: boolean
}

export type FaqSearchResult = {
  id: string
  community: { id: string; name: string }
  question: SnippetPart[]
  answer: SnippetPart[]
}

export type MessageSearchPage = {
  /** Best FAQ matches, only on the first page. */
  faq: FaqSearchResult[]
  results: MessageSearchResult[]
  /** Estimated by the search engine. */
  total: number
  /** Pass as `offset` to load more results, `null` on the last page. */
  nextOffset: number | null
}

export type AttachmentCategory =
  | 'image'
  | 'pdf'
  | 'document'
  | 'spreadsheet'
  | 'other'

export type FileSearchResult = {
  /** Id of the message the file is attached to. */
  id: string
  file: {
    name: SnippetPart[]
    mimeType: string
    size: number
    category: AttachmentCategory
  }
  author: { id: string; pseudo: string }
  community: { id: string; name: string }
  subGroup: { id: string; name: string }
  createdAt: string
}

export type FileSearchPage = {
  results: FileSearchResult[]
  /** Estimated by the search engine. */
  total: number
  /** Pass as `offset` to load more results, `null` on the last page. */
  nextOffset: number | null
}
