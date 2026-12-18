import { useInfiniteQuery } from '@tanstack/react-query'
import { type CommunitySearchResult } from '@/types/api'
import { api } from '@/lib/api-client'

export const MIN_SEARCH_LENGTH = 2
// Must match `SEARCH_PAGE_SIZE` on the backend: a shorter page means there is no next one.
const PAGE_SIZE = 20

/** Prefix of every search: invalidating it refreshes all cached results and their stats. */
export const searchCommunitiesQueryKey = ['communities', 'search']

const searchCommunities = (
  term: string,
  page: number
): Promise<CommunitySearchResult[]> => {
  return api.get('/api/communities/search', { params: { q: term, page } })
}

/** Pages of matching communities, the ones the user has not joined first. */
export const useSearchCommunities = (term: string) => {
  const trimmed = term.trim()
  // Empty lists every community; a single character is too broad to search.
  const enabled = trimmed.length === 0 || trimmed.length >= MIN_SEARCH_LENGTH

  return useInfiniteQuery({
    queryKey: [...searchCommunitiesQueryKey, trimmed],
    queryFn: ({ pageParam }) => searchCommunities(trimmed, pageParam),
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) =>
      lastPage.length === PAGE_SIZE ? allPages.length : undefined,
    enabled,
  })
}
