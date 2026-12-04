import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api-client'
import { searchCommunitiesQueryKey } from './search-communities'

const requestToJoin = (communityId: string): Promise<{ status: 'PENDING' }> => {
  return api.post(`/api/communities/${communityId}/join-requests`)
}

type UseRequestToJoinOptions = {
  onSuccess?: () => void
}

/** Asks to join a private community; one of its moderators then accepts or rejects it. */
export const useRequestToJoin = ({
  onSuccess,
}: UseRequestToJoinOptions = {}) => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: requestToJoin,
    onSuccess: () => {
      // Search results tell whether a request is pending: refresh them to show it.
      queryClient.invalidateQueries({ queryKey: searchCommunitiesQueryKey })
      onSuccess?.()
    },
  })
}
