import type { CommunityActivityStats } from "../domain/community.types";
import type { CommunityRepositoryPort } from "../database/community.repository.port";
import type { MessageRepositoryPort } from "../database/message.repository.port";

/** Stats cover the last 30 days, except the last message date. */
const ACTIVITY_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Loads the recent activity of each community, with one grouped query per repository rather than
 * two per community. Every requested id gets an entry: a community without any member or message
 * reports zeros.
 */
export async function loadActivityStats(
  communityRepository: Pick<CommunityRepositoryPort, "countMembers">,
  messageRepository: Pick<MessageRepositoryPort, "getActivity">,
  communityIds: string[],
): Promise<Map<string, CommunityActivityStats>> {
  if (communityIds.length === 0) return new Map();

  const since = new Date(Date.now() - ACTIVITY_WINDOW_MS);
  const [memberCounts, activity] = await Promise.all([
    communityRepository.countMembers(communityIds),
    // Stats are secondary: a failing aggregate must not take down the pages that show them.
    messageRepository.getActivity(communityIds, since).catch((error: unknown) => {
      console.error("[community-activity-stats] activité non chargée :", error);
      return new Map<string, never>();
    }),
  ]);

  return new Map(
    communityIds.map((id) => {
      // A community that has never had a message is absent from `activity`.
      const messages = activity.get(id);
      return [
        id,
        {
          memberCount: memberCounts.get(id) ?? 0,
          activeMemberCount: messages?.activeMemberCount ?? 0,
          messageCount: messages?.messageCount ?? 0,
          lastMessageAt: messages?.lastMessageAt ?? null,
        },
      ];
    }),
  );
}

/** Stats of a community that has no member nor message: what `loadActivityStats` reports for it. */
export const EMPTY_ACTIVITY_STATS: CommunityActivityStats = {
  memberCount: 0,
  activeMemberCount: 0,
  messageCount: 0,
  lastMessageAt: null,
};
