import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api-client'
import { attachmentUrl } from './channel-messages'

/**
 * Loads an image attached to a message (US-054), as an object URL to use in `<img src>`. The API
 * needs the bearer token, which an `<img src>` can't send, so the image is fetched as a blob.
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
        attachmentUrl(communityId, subGroupId, messageId),
        { responseType: 'blob' }
      )
      return URL.createObjectURL(blob)
    },
    staleTime: Infinity,
    gcTime: Infinity,
  })
}
