import { useMutation, useQueryClient } from '@tanstack/react-query'
import { type CommunityWithoutJoined } from '@/types/api'
import { api } from '@/lib/api-client'
import { myCommunitiesQueryKey } from './get-my-communities'
import { searchCommunitiesQueryKey } from './search-communities'

const joinCommunity = (
  communityId: string
): Promise<CommunityWithoutJoined> => {
  return api.post(`/api/communities/${communityId}/join`)
}

type UseJoinCommunityOptions = {
  onSuccess?: (data: CommunityWithoutJoined) => void
}

export const useJoinCommunity = ({
  onSuccess,
}: UseJoinCommunityOptions = {}) => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: joinCommunity,
    onSuccess: (data) => {
      // The user now belongs to this community: refresh their membership list, and the member
      // counts shown in search results.
      queryClient.invalidateQueries({ queryKey: myCommunitiesQueryKey })
      queryClient.invalidateQueries({ queryKey: searchCommunitiesQueryKey })
      onSuccess?.(data)
    },
  })
}
