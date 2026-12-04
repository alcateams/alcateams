import { useQuery } from '@tanstack/react-query'
import { type CommunityMemberProfile } from '@/types/api'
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

/**
 * Fetches one member's profile (join date, activity, warnings). Reserved to moderators
 * server-side; `enabled` lets the caller skip the request until the profile is opened.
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
  })
}
