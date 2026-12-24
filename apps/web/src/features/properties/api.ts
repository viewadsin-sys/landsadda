import type {
  PaginationMeta,
  PropertyDetail,
  PropertySummary,
} from '@landsadda/shared-types';
import {
  propertySearchParamsSchema,
  serializePropertySearchQuery,
  type PropertySearchParams,
} from '@landsadda/validation';
import { queryOptions } from '@tanstack/react-query';
import { apiList, apiRequest } from '../../lib/api-client';

export type { PropertySearchParams };

export const PROPERTY_PAGE_SIZE = 12;

/** Reads known values from URLSearchParams and drops invalid fields. */
export function parsePropertySearch(input: string | URLSearchParams): PropertySearchParams {
  const params = typeof input === 'string' ? new URLSearchParams(input) : input;
  const raw: Record<string, string | string[]> = {};

  for (const key of new Set(params.keys())) {
    if (key === 'amenities') {
      const values = params
        .getAll(key)
        .flatMap((value) => value.split(','))
        .map((value) => value.trim().toLowerCase())
        .filter(Boolean);
      if (values.length > 0) raw[key] = [...new Set(values)].slice(0, 10);
    } else {
      const value = params.get(key);
      if (value !== null && value.trim() !== '') raw[key] = value;
    }
  }

  // Numeric and boolean query values arrive as text. Convert them before parsing.
  const numericKeys = ['minPrice', 'maxPrice', 'minArea', 'maxArea', 'page', 'limit'] as const;
  const candidate: Record<string, unknown> = { ...raw };

  for (const key of numericKeys) {
    const value = candidate[key];
    if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))) {
      candidate[key] = Number(value);
    } else if (typeof value === 'string') {
      delete candidate[key];
    }
  }

  if (typeof candidate.featured === 'string') {
    candidate.featured = candidate.featured === 'true';
  }

  const parsed = propertySearchParamsSchema.safeParse(candidate);
  return parsed.success ? parsed.data : {};
}

/** Builds a stable query string. Invalid input falls back to an empty string. */
export function propertySearchQuery(input: PropertySearchParams): string {
  try {
    return serializePropertySearchQuery(input);
  } catch {
    return '';
  }
}

export function propertySearchHref(input: PropertySearchParams): string {
  const query = propertySearchQuery(input);
  return query ? `/properties?${query}` : '/properties';
}

export interface PropertyListResult {
  items: PropertySummary[];
  pagination: PaginationMeta | null;
}

export function buildPropertyListPath(input: PropertySearchParams): string {
  const query = propertySearchQuery({
    sort: 'newest',
    page: 1,
    limit: PROPERTY_PAGE_SIZE,
    ...input,
  });
  return query ? `/properties?${query}` : '/properties';
}

export async function listProperties(input: PropertySearchParams): Promise<PropertyListResult> {
  return apiList<PropertySummary>(buildPropertyListPath(input));
}

export const propertyListQuery = (input: PropertySearchParams) => {
  const path = buildPropertyListPath(input);
  return queryOptions({
    queryKey: ['properties', 'list', path],
    queryFn: () => apiList<PropertySummary>(path),
    staleTime: 30_000,
  });
};

export async function getPropertyBySlug(slug: string): Promise<PropertyDetail> {
  return apiRequest<PropertyDetail>(`/properties/${encodeURIComponent(slug)}`);
}

export const propertyDetailQuery = (slug: string) =>
  queryOptions({
    queryKey: ['properties', 'detail', slug],
    queryFn: () => getPropertyBySlug(slug),
    staleTime: 60_000,
  });

async function listSimpleProperties(path: string): Promise<PropertySummary[]> {
  return apiRequest<PropertySummary[]>(path);
}

export const featuredPropertiesQuery = (limit = 6) =>
  queryOptions({
    queryKey: ['properties', 'featured', limit],
    queryFn: () => listSimpleProperties(`/properties/featured?limit=${limit}`),
    staleTime: 60_000,
  });

export const latestPropertiesQuery = (limit = 6) =>
  queryOptions({
    queryKey: ['properties', 'latest', limit],
    queryFn: () => listSimpleProperties(`/properties/latest?limit=${limit}`),
    staleTime: 60_000,
  });
