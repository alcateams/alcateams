import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api-client'
import { memberProfileQueryKey } from './get-member'

type WarnMemberInput = {
  communityId: string
  userId: string
}

const warnMember = ({
  communityId,
  userId,
}: WarnMemberInput): Promise<{ userId: string; warningCount: number }> => {
  return api.post(`/api/communities/${communityId}/members/${userId}/warnings`)
}

export const useWarnMember = (communityId: string) => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: warnMember,
    onSuccess: (_data, variables) => {
      // Refresh the member's profile so the warning count reflects the new warning.
      queryClient.invalidateQueries({
        queryKey: memberProfileQueryKey(communityId, variables.userId),
      })
    },
  })
}
