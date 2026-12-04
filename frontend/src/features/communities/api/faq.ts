import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { type FaqEntry } from '@/types/api'
import { api } from '@/lib/api-client'

export const faqQueryKey = (communityId: string) => [
  'communities',
  communityId,
  'faq',
]

/** The community's FAQ, in the order it was written. */
export const useFaq = (communityId: string) => {
  return useQuery({
    queryKey: faqQueryKey(communityId),
    queryFn: (): Promise<{ entries: FaqEntry[] }> =>
      api.get(`/api/communities/${communityId}/faq`),
    select: (data) => data.entries,
  })
}

type SaveFaqEntryInput = {
  /** Omitted to add a new entry. */
  id?: string
  question: string
  answer: string
}

/** Adds or edits a FAQ entry (moderators only). */
export const useSaveFaqEntry = (communityId: string) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...content }: SaveFaqEntryInput): Promise<FaqEntry> =>
      id
        ? api.put(`/api/communities/${communityId}/faq/${id}`, content)
        : api.post(`/api/communities/${communityId}/faq`, content),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: faqQueryKey(communityId) }),
  })
}

/** Deletes a FAQ entry (moderators only). */
export const useDeleteFaqEntry = (communityId: string) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string): Promise<void> =>
      api.delete(`/api/communities/${communityId}/faq/${id}`),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: faqQueryKey(communityId) }),
  })
}
