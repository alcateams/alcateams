import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api-client'
import { communityMembersQueryKey } from './get-community-members'

type ExcludeMemberInput = {
  communityId: string
  userId: string
}

const excludeMember = ({
  communityId,
  userId,
}: ExcludeMemberInput): Promise<void> => {
  return api.delete(`/api/communities/${communityId}/members/${userId}`)
}

export const useExcludeMember = (communityId: string) => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: excludeMember,
    onSuccess: () => {
      // The member is gone: refresh the member list so the table drops them.
      queryClient.invalidateQueries({
        queryKey: communityMembersQueryKey(communityId),
      })
    },
  })
}
