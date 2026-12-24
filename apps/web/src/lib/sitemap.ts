import type { DeveloperSummary, LocationSummary, PropertySummary } from '@landsadda/shared-types';
import { BLOG_POSTS } from '../features/blog/content';
import { apiList, setServerApiBaseUrl } from './api-client';
import { buildSitemapXml, type SitemapEntry } from './seo';

const MAX_PAGES = 50;

/** Public pages that always exist and do not depend on the API. */
export function staticSitemapEntries(): SitemapEntry[] {
  return [
    { path: '/', changefreq: 'daily', priority: 1.0 },
    { path: '/properties', changefreq: 'daily', priority: 0.9 },
    { path: '/locations', changefreq: 'weekly', priority: 0.8 },
    { path: '/developers', changefreq: 'weekly', priority: 0.8 },
    { path: '/blog', changefreq: 'weekly', priority: 0.7 },
    ...BLOG_POSTS.map<SitemapEntry>((post) => ({
      path: `/blog/${post.slug}`,
      lastmod: post.updatedAt ?? post.publishedAt,
      changefreq: 'monthly',
      priority: 0.6,
    })),
    { path: '/contact', changefreq: 'monthly', priority: 0.5 },
    { path: '/privacy-policy', changefreq: 'yearly', priority: 0.3 },
    { path: '/terms-of-use', changefreq: 'yearly', priority: 0.3 },
    { path: '/disclaimer', changefreq: 'yearly', priority: 0.3 },
  ];
}

async function fetchAllPages<T>(
  buildPath: (page: number, limit: number) => string,
  limit: number,
): Promise<T[]> {
  const items: T[] = [];

  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const result = await apiList<T>(buildPath(page, limit));
    items.push(...result.items);

    const totalPages = result.pagination?.totalPages ?? 1;
    if (page >= totalPages || result.items.length === 0) break;
  }

  return items;
}

/** Fetches published properties, locations and developers. Each source is optional. */
export async function buildDynamicSitemapEntries(): Promise<SitemapEntry[]> {
  const [properties, locations, developers] = await Promise.all([
    fetchAllPages<PropertySummary>(
      (page, limit) => `/properties?limit=${limit}&page=${page}&sort=newest`,
      48,
    ).catch(() => [] as PropertySummary[]),
    fetchAllPages<LocationSummary>(
      (page, limit) => `/locations?limit=${limit}&page=${page}`,
      100,
    ).catch(() => [] as LocationSummary[]),
    fetchAllPages<DeveloperSummary>(
      (page, limit) => `/developers?limit=${limit}&page=${page}`,
      48,
    ).catch(() => [] as DeveloperSummary[]),
  ]);

  return [
    ...properties.map<SitemapEntry>((property) => ({
      path: `/properties/${property.slug}`,
      lastmod: property.updatedAt,
      changefreq: 'weekly',
      priority: 0.8,
    })),
    ...locations.map<SitemapEntry>((location) => ({
      path: `/locations/${location.slug}`,
      lastmod: location.updatedAt,
      changefreq: 'monthly',
      priority: 0.6,
    })),
    ...developers.map<SitemapEntry>((developer) => ({
      path: `/developers/${developer.slug}`,
      lastmod: developer.updatedAt,
      changefreq: 'monthly',
      priority: 0.6,
    })),
  ];
}

/** Auth and account pages are prerendered for static hosting but kept out of the sitemap. */
const PRERENDER_ONLY_PATHS = [
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
  '/verify-email',
  '/account',
];

/** All paths that should be prerendered or listed in the sitemap. */
export async function listPrerenderPaths(apiBaseUrl?: string | null): Promise<string[]> {
  setServerApiBaseUrl(apiBaseUrl ?? null);

  try {
    const dynamic = await buildDynamicSitemapEntries();
    const entries = [...staticSitemapEntries(), ...dynamic];
    return [...new Set([...entries.map((entry) => entry.path), ...PRERENDER_ONLY_PATHS])];
  } finally {
    setServerApiBaseUrl(null);
  }
}

/** Builds the full sitemap XML. API failures fall back to static pages only. */
export async function renderSitemapXml(
  siteUrl: string,
  apiBaseUrl?: string | null,
): Promise<string> {
  setServerApiBaseUrl(apiBaseUrl ?? null);

  try {
    const dynamic = await buildDynamicSitemapEntries();
    return buildSitemapXml([...staticSitemapEntries(), ...dynamic], siteUrl);
  } finally {
    setServerApiBaseUrl(null);
  }
}
