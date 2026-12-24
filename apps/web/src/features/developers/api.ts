import type {
  DeveloperDetail,
  DeveloperSummary,
  PaginationMeta,
} from '@landsadda/shared-types';
import { queryOptions } from '@tanstack/react-query';
import { apiList, apiRequest } from '../../lib/api-client';

export interface DeveloperListParams {
  q?: string;
  featured?: boolean;
  page?: number;
  limit?: number;
}

function buildDeveloperListPath(params: DeveloperListParams = {}): string {
  const search = new URLSearchParams();

  if (params.q?.trim()) search.set('q', params.q.trim());
  if (params.featured !== undefined) search.set('featured', String(params.featured));
  if (params.page && params.page > 1) search.set('page', String(params.page));
  if (params.limit && params.limit !== 12) search.set('limit', String(params.limit));

  const query = search.toString();
  return query ? `/developers?${query}` : '/developers';
}

export async function listDevelopers(
  params: DeveloperListParams = {},
): Promise<{ items: DeveloperSummary[]; pagination: PaginationMeta | null }> {
  return apiList<DeveloperSummary>(buildDeveloperListPath(params));
}

export const developerListQuery = (params: DeveloperListParams = {}) => {
  const path = buildDeveloperListPath(params);
  return queryOptions({
    queryKey: ['developers', 'list', path],
    queryFn: () => apiList<DeveloperSummary>(path),
    staleTime: 60_000,
  });
};

export async function getDeveloperBySlug(slug: string): Promise<DeveloperDetail> {
  return apiRequest<DeveloperDetail>(`/developers/${encodeURIComponent(slug)}`);
}

export const developerDetailQuery = (slug: string) =>
  queryOptions({
    queryKey: ['developers', 'detail', slug],
    queryFn: () => getDeveloperBySlug(slug),
    staleTime: 60_000,
  });
