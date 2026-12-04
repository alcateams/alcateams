import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api-client'
import { myCommunitiesQueryKey } from './get-my-communities'
import { searchCommunitiesQueryKey } from './search-communities'

const leaveCommunity = (communityId: string): Promise<void> => {
  return api.post(`/api/communities/${communityId}/leave`)
}

type UseLeaveCommunityOptions = {
  onSuccess?: () => void
}

export const useLeaveCommunity = ({
  onSuccess,
}: UseLeaveCommunityOptions = {}) => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: leaveCommunity,
    onSuccess: () => {
      // The user no longer belongs to this community: refresh their membership list, and the member
      // counts shown in search results.
      queryClient.invalidateQueries({ queryKey: myCommunitiesQueryKey })
      queryClient.invalidateQueries({ queryKey: searchCommunitiesQueryKey })
      onSuccess?.()
    },
  })
}
