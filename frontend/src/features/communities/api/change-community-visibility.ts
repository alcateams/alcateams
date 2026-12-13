
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api-client'
import { communityQueryKey } from './get-community'

type ChangeCommunityVisibilityInput = {
    communityId: string
    isPrivate: boolean
}

const changeCommunityVisibility = ({
                                       communityId,
                                       isPrivate,
                                   }: ChangeCommunityVisibilityInput): Promise<{ isPrivate: boolean }> => {
    return api.patch(`/api/communities/${communityId}/visibility`, {
        isPrivate,
    })
}

export const useChangeCommunityVisibility = (communityId: string) => {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: changeCommunityVisibility,
        onSuccess: () => {
            queryClient.invalidateQueries({
                queryKey: communityQueryKey(communityId),
            })
        },
    })
}
