import type { SearchFilterOptions, SearchAutocompleteResult } from '@landsadda/shared-types';
import { queryOptions } from '@tanstack/react-query';
import { apiRequest } from '../../lib/api-client';

/** Cached filter metadata for public search forms. */
export const filterOptionsQuery = () =>
  queryOptions({
    queryKey: ['search', 'filters'],
    queryFn: () => apiRequest<SearchFilterOptions>('/search/filters'),
    staleTime: 5 * 60_000,
  });

/** Autocomplete suggestions. The API requires at least 2 characters. */
export async function fetchAutocomplete(query: string): Promise<SearchAutocompleteResult> {
  const search = query.trim();
  if (search.length < 2) {
    return { query: search, locations: [], properties: [] };
  }

  return apiRequest<SearchAutocompleteResult>(
    `/search/autocomplete?q=${encodeURIComponent(search)}&limit=5`,
  );
}
