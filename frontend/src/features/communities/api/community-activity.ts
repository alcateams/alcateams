import { useQuery } from '@tanstack/react-query'
import { type ActivityPeriod, type CommunityActivityHistory } from '@/types/api'
import { api } from '@/lib/api-client'

const getCommunityActivity = (
  communityId: string,
  period: ActivityPeriod
): Promise<CommunityActivityHistory> => {
  return api.get(`/api/communities/${communityId}/activity`, {
    params: { period },
  })
}

/** A community's message history, fetched only once `enabled` (when its chart is shown). */
export const useCommunityActivity = (
  communityId: string,
  period: ActivityPeriod,
  enabled: boolean
) => {
  return useQuery({
    queryKey: ['communities', communityId, 'activity', period],
    queryFn: () => getCommunityActivity(communityId, period),
    enabled,
  })
}
