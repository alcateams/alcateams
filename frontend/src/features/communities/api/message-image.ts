import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api-client'
import { messageImageUrl } from './channel-messages'

/**
 * Loads the image shared in a message, as an object URL to use in `<img src>`. The API needs the
 * auth header, which an `<img src>` can't send, so the image is fetched as a blob first.
 *
 * A shared image never changes, so it is fetched once and kept for the session (`gcTime:
 * Infinity`): each image gets a single object URL, reused by the thumbnail and the full-size
 * view, and released when the page is left.
 */
export const useMessageImage = (
  communityId: string,
  subGroupId: string,
  messageId: string
) => {
  return useQuery({
    // Outside the `['communities', …]` keys on purpose: refreshing a channel's messages must
    // not refetch every image (and create a new object URL each time).
    queryKey: ['message-image', communityId, subGroupId, messageId],
    queryFn: async (): Promise<string> => {
      const blob: Blob = await api.get(
        messageImageUrl(communityId, subGroupId, messageId),
        { responseType: 'blob' }
      )
      return URL.createObjectURL(blob)
    },
    staleTime: Infinity,
    gcTime: Infinity,
  })
}
