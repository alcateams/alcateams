import { useInfiniteQuery } from '@tanstack/react-query'
import {
  type AttachmentCategory,
  type FileSearchPage,
  type MessageSearchSort,
} from '@/types/api'
import { api } from '@/lib/api-client'

const PAGE_SIZE = 20

export type FileSearchParams = {
  /** May be empty: the most recent files are listed then. */
  q: string
  /** All of the user's communities when absent. */
  communityId?: string
  /** One channel of `communityId`. */
  subGroupId?: string
  type?: AttachmentCategory
  sort: MessageSearchSort
}

const searchFiles = (
  params: FileSearchParams,
  offset: number
): Promise<FileSearchPage> => {
  return api.get('/api/search/files', {
    params: { ...params, offset, limit: PAGE_SIZE },
  })
}

export const useSearchFiles = (
  params: FileSearchParams,
  { enabled }: { enabled: boolean }
) => {
  return useInfiniteQuery({
    queryKey: ['search', 'files', params],
    queryFn: ({ pageParam }) => searchFiles(params, pageParam),
    initialPageParam: 0,
    getNextPageParam: (lastPage) => lastPage.nextOffset ?? undefined,
    enabled,
    // Keep showing the previous results while the next query loads, instead of flashing empty.
    placeholderData: (previous) => previous,
  })
}
