import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { type KnowledgeEntry, type Message } from '@/types/api'
import { api } from '@/lib/api-client'

/** Tags used across the entries, most used first, with their count. */
export function countTags(entries: KnowledgeEntry[]): [string, number][] {
  const counts = new Map<string, number>()
  for (const entry of entries)
    for (const tag of entry.tags)
      counts.set(tag.name, (counts.get(tag.name) ?? 0) + 1)
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
}

export const knowledgeQueryKey = (communityId: string) => [
  'communities',
  communityId,
  'knowledge',
]

const getKnowledge = (
  communityId: string
): Promise<{ entries: KnowledgeEntry[] }> => {
  return api.get(`/api/communities/${communityId}/knowledge`)
}

/** The community's knowledge base: its pinned messages, most recently pinned first. */
export const useKnowledge = (communityId: string) => {
  return useQuery({
    queryKey: knowledgeQueryKey(communityId),
    queryFn: () => getKnowledge(communityId),
    select: (data) => data.entries,
  })
}

type PinMessageInput = {
  messageId: string
  pinned: boolean
  /** Replaces the message's tags when pinning; kept when omitted. */
  tags?: string[]
}

/** Pins (adds to the knowledge base) or unpins a message, optionally retagging it. */
export const usePinMessage = (communityId: string) => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      messageId,
      pinned,
      tags,
    }: PinMessageInput): Promise<Message> => {
      const url = `/api/communities/${communityId}/messages/${messageId}/pin`
      return pinned ? api.put(url, { tags }) : api.delete(url)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: knowledgeQueryKey(communityId),
      })
      // Every channel thread of the community: the message shows its pin and tags there.
      queryClient.invalidateQueries({
        queryKey: ['communities', communityId, 'channels'],
      })
    },
  })
}
