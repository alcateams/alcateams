import { useQuery } from '@tanstack/react-query'
import {
  type ActivityPeriod,
  type CommunityActivityHistory,
  type CommunityMemberProfile,
} from '@/types/api'
import { api } from '@/lib/api-client'

export const memberProfileQueryKey = (communityId: string, userId: string) => [
  'communities',
  communityId,
  'members',
  userId,
]

const getMember = (
  communityId: string,
  userId: string
): Promise<CommunityMemberProfile> => {
  return api.get(`/api/communities/${communityId}/members/${userId}`)
}

const getMemberActivity = (
  communityId: string,
  userId: string,
  period: ActivityPeriod
): Promise<CommunityActivityHistory> => {
  return api.get(`/api/communities/${communityId}/members/${userId}/activity`, {
    params: { period },
  })
}

/**
 * Fetches one member's profile (join date, activity; email and warnings for a moderator).
 * Open to every member of the community; `enabled` skips the request until the profile is
 * opened. No retry: a 404 means the author has left the community, which retrying won't change.
 */
export const useMemberProfile = (
  communityId: string,
  userId: string | null,
  enabled: boolean
) => {
  return useQuery({
    queryKey: memberProfileQueryKey(communityId, userId ?? ''),
    queryFn: () => getMember(communityId, userId as string),
    enabled: enabled && userId !== null,
    retry: false,
  })
}

/** One member's message histogram over `period`, for their profile. */
export const useMemberActivity = (
  communityId: string,
  userId: string | null,
  period: ActivityPeriod,
  enabled: boolean
) => {
  return useQuery({
    queryKey: [
      ...memberProfileQueryKey(communityId, userId ?? ''),
      'activity',
      period,
    ],
    queryFn: () => getMemberActivity(communityId, userId as string, period),
    enabled: enabled && userId !== null,
    retry: false,
  })
}
