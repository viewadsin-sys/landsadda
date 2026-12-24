import type {
  LocationDetail,
  LocationSummary,
  LocationTreeNode,
  PaginationMeta,
} from '@landsadda/shared-types';
import { queryOptions } from '@tanstack/react-query';
import { apiList, apiRequest } from '../../lib/api-client';

export interface LocationListParams {
  q?: string;
  type?: string;
  featured?: boolean;
  parent?: string;
  page?: number;
  limit?: number;
}

function buildLocationListPath(params: LocationListParams = {}): string {
  const search = new URLSearchParams();

  if (params.q?.trim()) search.set('q', params.q.trim());
  if (params.type) search.set('type', params.type);
  if (params.featured !== undefined) search.set('featured', String(params.featured));
  if (params.parent) search.set('parent', params.parent);
  if (params.page && params.page > 1) search.set('page', String(params.page));
  if (params.limit && params.limit !== 50) search.set('limit', String(params.limit));

  const query = search.toString();
  return query ? `/locations?${query}` : '/locations';
}

export async function listLocations(
  params: LocationListParams = {},
): Promise<{ items: LocationSummary[]; pagination: PaginationMeta | null }> {
  return apiList<LocationSummary>(buildLocationListPath(params));
}

export const locationListQuery = (params: LocationListParams = {}) => {
  const path = buildLocationListPath(params);
  return queryOptions({
    queryKey: ['locations', 'list', path],
    queryFn: () => apiList<LocationSummary>(path),
    staleTime: 60_000,
  });
};

export const featuredLocationsQuery = (limit = 8) =>
  queryOptions({
    queryKey: ['locations', 'featured', limit],
    queryFn: () => apiRequest<LocationSummary[]>(`/locations/featured?limit=${limit}`),
    staleTime: 60_000,
  });

export const locationTreeQuery = () =>
  queryOptions({
    queryKey: ['locations', 'tree'],
    queryFn: () => apiRequest<LocationTreeNode[]>('/locations/tree'),
    staleTime: 5 * 60_000,
  });

export async function getLocationBySlug(slug: string): Promise<LocationDetail> {
  return apiRequest<LocationDetail>(`/locations/${encodeURIComponent(slug)}`);
}

export const locationDetailQuery = (slug: string) =>
  queryOptions({
    queryKey: ['locations', 'detail', slug],
    queryFn: () => getLocationBySlug(slug),
    staleTime: 60_000,
  });
