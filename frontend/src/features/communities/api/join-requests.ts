import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { type JoinRequest, type JoinRequestDecision } from '@/types/api'
import { api } from '@/lib/api-client'
import { communityMembersQueryKey } from './get-community-members'
import { myCommunitiesQueryKey } from './get-my-communities'

export const joinRequestsQueryKey = (communityId: string) => [
  'communities',
  communityId,
  'join-requests',
]

const getJoinRequests = (communityId: string): Promise<JoinRequest[]> => {
  return api.get(`/api/communities/${communityId}/join-requests`)
}

/**
 * Fetches the pending requests to join a community. Reserved to moderators server-side, so
 * `enabled` lets the caller skip the request (and the guaranteed 403) for anyone else.
 */
export const useJoinRequests = (communityId: string, enabled: boolean) => {
  return useQuery({
    queryKey: joinRequestsQueryKey(communityId),
    queryFn: () => getJoinRequests(communityId),
    enabled,
  })
}

type DecideJoinRequestInput = {
  userId: string
  status: JoinRequestDecision
}

/** Accepts or rejects a pending request; the requester is notified of the decision. */
export const useDecideJoinRequest = (communityId: string) => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ userId, status }: DecideJoinRequestInput): Promise<void> =>
      api.patch(`/api/communities/${communityId}/join-requests/${userId}`, {
        status,
      }),
    onSuccess: () => {
      // The request is gone, an accepted requester is now a member, and the pending count shown
      // on the community card changed.
      queryClient.invalidateQueries({
        queryKey: joinRequestsQueryKey(communityId),
      })
      queryClient.invalidateQueries({
        queryKey: communityMembersQueryKey(communityId),
      })
      queryClient.invalidateQueries({ queryKey: myCommunitiesQueryKey })
    },
  })
}
