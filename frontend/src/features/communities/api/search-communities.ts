import { useQuery } from '@tanstack/react-query'
import { type CommunitySearchResult } from '@/types/api'
import { api } from '@/lib/api-client'

export const MIN_SEARCH_LENGTH = 2

/** Prefix of every search: invalidating it refreshes all cached results and their stats. */
export const searchCommunitiesQueryKey = ['communities', 'search']

const searchCommunities = (term: string): Promise<CommunitySearchResult[]> => {
  return api.get('/api/communities/search', { params: { q: term } })
}

export const useSearchCommunities = (term: string) => {
  const trimmed = term.trim()
  // Empty lists the first communities; a single character is too broad to search.
  const enabled = trimmed.length === 0 || trimmed.length >= MIN_SEARCH_LENGTH

  return useQuery({
    queryKey: [...searchCommunitiesQueryKey, trimmed],
    queryFn: () => searchCommunities(trimmed),
    enabled,
  })
}
