import { useMutation, useQueryClient } from '@tanstack/react-query'
import { type SubGroup } from '@/types/api'
import { api } from '@/lib/api-client'
import { communityQueryKey } from './get-community'
import { myCommunitiesQueryKey } from './get-my-communities'

export const useJoinSubGroup = (communityId: string) => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (subGroupId: string): Promise<SubGroup> =>
      api.post(`/api/communities/${communityId}/subgroups/${subGroupId}/join`),
    // Refetch so `joined` flips and the thread loads; the search channel picker reads the list too.
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({
          queryKey: communityQueryKey(communityId),
        }),
        queryClient.invalidateQueries({ queryKey: myCommunitiesQueryKey }),
      ]),
  })
}
