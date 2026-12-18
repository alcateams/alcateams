import { useInfiniteQuery } from '@tanstack/react-query'
import { type CommunitySearchResult } from '@/types/api'
import { api } from '@/lib/api-client'

export const MIN_SEARCH_LENGTH = 2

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
    // An empty page ends the list, so the page size lives only on the backend.
    getNextPageParam: (lastPage, allPages) =>
      lastPage.length > 0 ? allPages.length : undefined,
    enabled,
  })
}
