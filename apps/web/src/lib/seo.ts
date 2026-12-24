import type {
  DeveloperDetail,
  LocationDetail,
  PropertySummary,
} from '@landsadda/shared-types';
import { metaDescription } from './format';

export interface StructuredData {
  '@context': 'https://schema.org';
  '@type': string;
  [key: string]: unknown;
}

export interface PageMeta {
  title: string;
  description: string;
  /** Root-relative path such as "/properties/my-property". */
  path: string;
  image?: string | null;
  type?: 'website' | 'article';
  robots?: string;
  jsonLd?: StructuredData[];
  /** HTTP status used by the server renderer. */
  status?: number;
  /** Set to true for 404 and private pages so no canonical link is written. */
  noCanonical?: boolean;
}

export interface ResolvedMeta {
  title: string;
  description: string;
  canonical: string | null;
  robots: string;
  type: 'website' | 'article';
  image: string | null;
  jsonLd: StructuredData[];
  status: number;
}

export const DEFAULT_TITLE = 'LANDSADDA | Find. Compare. Invest.';
export const DEFAULT_DESCRIPTION =
  'Discover open plots, villa plots, villas and apartments in Hyderabad and Telangana. Compare prices, approvals and locations with LANDSADDA.';

export function brandTitle(title: string): string {
  return title.includes('LANDSADDA') ? title : `${title} | LANDSADDA`;
}

export function absoluteUrl(pathOrUrl: string, siteUrl: string): string {
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;

  const base = siteUrl.replace(/\/+$/, '');
  const path = pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`;
  return `${base}${path}`;
}

export function resolveMeta(meta: PageMeta, siteUrl: string): ResolvedMeta {
  const canonical = meta.noCanonical ? null : absoluteUrl(meta.path || '/', siteUrl);

  return {
    title: meta.title || DEFAULT_TITLE,
    description: meta.description || DEFAULT_DESCRIPTION,
    canonical,
    robots: meta.robots ?? 'index,follow',
    type: meta.type ?? 'website',
    image: meta.image ? absoluteUrl(meta.image, siteUrl) : null,
    jsonLd: meta.jsonLd ?? [],
    status: meta.status ?? 200,
  };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function safeJson(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
}

/** Builds the HTML head tags used by the server renderer. */
export function renderHeadTags(meta: PageMeta, siteUrl: string): string {
  const resolved = resolveMeta(meta, siteUrl);
  const tags: string[] = [
    `<title>${escapeHtml(resolved.title)}</title>`,
    `<meta name="description" content="${escapeHtml(resolved.description)}" />`,
    `<meta name="robots" content="${escapeHtml(resolved.robots)}" />`,
  ];

  if (resolved.canonical) {
    tags.push(`<link rel="canonical" href="${escapeHtml(resolved.canonical)}" />`);
  }

  tags.push(
    `<meta property="og:type" content="${resolved.type === 'article' ? 'article' : 'website'}" />`,
    `<meta property="og:site_name" content="LANDSADDA" />`,
    `<meta property="og:title" content="${escapeHtml(resolved.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(resolved.description)}" />`,
  );

  if (resolved.canonical) {
    tags.push(`<meta property="og:url" content="${escapeHtml(resolved.canonical)}" />`);
  }

  if (resolved.image) {
    tags.push(`<meta property="og:image" content="${escapeHtml(resolved.image)}" />`);
  }

  tags.push(
    `<meta name="twitter:card" content="${resolved.image ? 'summary_large_image' : 'summary'}" />`,
    `<meta name="twitter:title" content="${escapeHtml(resolved.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(resolved.description)}" />`,
  );

  for (const item of resolved.jsonLd) {
    tags.push(`<script type="application/ld+json">${safeJson(item)}</script>`);
  }

  return tags.join('\n    ');
}

/* ----------------------------- Structured data ---------------------------- */

export function organizationStructuredData(siteUrl: string): StructuredData {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'LANDSADDA',
    url: absoluteUrl('/', siteUrl),
    slogan: 'Find. Compare. Invest.',
    description: DEFAULT_DESCRIPTION,
    email: 'hello@landsadda.com',
    areaServed: 'Hyderabad, Telangana, India',
  };
}

export function websiteStructuredData(siteUrl: string): StructuredData {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'LANDSADDA',
    url: absoluteUrl('/', siteUrl),
    potentialAction: {
      '@type': 'SearchAction',
      target: `${absoluteUrl('/properties', siteUrl)}?q={search_term_string}`,
      'query-input': 'required name=search_term_string',
    },
  };
}

export function breadcrumbStructuredData(
  items: Array<{ name: string; path: string }>,
  siteUrl: string,
): StructuredData {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path, siteUrl),
    })),
  };
}

export function propertyStructuredData(
  property: PropertySummary,
  siteUrl: string,
): StructuredData {
  const url = absoluteUrl(`/properties/${property.slug}`, siteUrl);

  return {
    '@context': 'https://schema.org',
    '@type': 'RealEstateListing',
    name: property.title,
    description: `${property.propertyType.name} ${property.listingType === 'RENT' ? 'for rent' : 'for sale'} in ${property.location.name}, ${property.address}.`,
    url,
    datePosted: property.publishedAt ?? property.createdAt,
    ...(property.primaryImage ? { image: property.primaryImage.url } : {}),
    address: {
      '@type': 'PostalAddress',
      streetAddress: property.address,
      addressLocality: property.location.name,
      addressRegion: 'Telangana',
      addressCountry: 'IN',
    },
    offers: {
      '@type': 'Offer',
      price: property.price,
      priceCurrency: 'INR',
      availability: 'https://schema.org/InStock',
      url,
    },
  };
}

export function placeStructuredData(location: LocationDetail, siteUrl: string): StructuredData {
  return {
    '@context': 'https://schema.org',
    '@type': 'Place',
    name: location.name,
    description: location.description ?? `Properties in ${location.name}.`,
    url: absoluteUrl(`/locations/${location.slug}`, siteUrl),
    ...(location.featuredImageUrl ? { image: location.featuredImageUrl } : {}),
    ...(location.latitude !== null && location.longitude !== null
      ? {
          geo: {
            '@type': 'GeoCoordinates',
            latitude: location.latitude,
            longitude: location.longitude,
          },
        }
      : {}),
    address: {
      '@type': 'PostalAddress',
      addressLocality: location.name,
      addressRegion: 'Telangana',
      addressCountry: 'IN',
    },
  };
}

export function developerStructuredData(
  developer: DeveloperDetail,
  siteUrl: string,
): StructuredData {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: developer.name,
    description: developer.description ?? `Property developer in Hyderabad and Telangana.`,
    url: absoluteUrl(`/developers/${developer.slug}`, siteUrl),
    ...(developer.logoUrl ? { logo: developer.logoUrl } : {}),
    ...(developer.websiteUrl ? { sameAs: [developer.websiteUrl] } : {}),
    ...(developer.email ? { email: developer.email } : {}),
    ...(developer.phone ? { telephone: developer.phone } : {}),
    ...(developer.headquarters
      ? {
          address: {
            '@type': 'PostalAddress',
            streetAddress: developer.headquarters,
            addressRegion: 'Telangana',
            addressCountry: 'IN',
          },
        }
      : {}),
  };
}

export function articleStructuredData(
  post: { slug: string; title: string; excerpt: string; publishedAt: string; updatedAt?: string },
  siteUrl: string,
): StructuredData {
  const url = absoluteUrl(`/blog/${post.slug}`, siteUrl);

  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title,
    description: metaDescription(post.excerpt, 300),
    datePublished: post.publishedAt,
    dateModified: post.updatedAt ?? post.publishedAt,
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    author: { '@type': 'Organization', name: 'LANDSADDA' },
    publisher: { '@type': 'Organization', name: 'LANDSADDA' },
    url,
  };
}

export function webPageStructuredData(
  name: string,
  description: string,
  path: string,
  siteUrl: string,
): StructuredData {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name,
    description,
    url: absoluteUrl(path, siteUrl),
  };
}

/* --------------------------- Sitemap and robots --------------------------- */

export interface SitemapEntry {
  path: string;
  lastmod?: string | null;
  changefreq?: 'daily' | 'weekly' | 'monthly' | 'yearly';
  priority?: number;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildSitemapXml(entries: SitemapEntry[], siteUrl: string): string {
  const seen = new Set<string>();
  const urls = entries
    .filter((entry) => {
      if (seen.has(entry.path)) return false;
      seen.add(entry.path);
      return true;
    })
    .map((entry) => {
      const parts = [`    <loc>${escapeXml(absoluteUrl(entry.path, siteUrl))}</loc>`];

      if (entry.lastmod) {
        parts.push(`    <lastmod>${escapeXml(entry.lastmod.slice(0, 10))}</lastmod>`);
      }

      if (entry.changefreq) {
        parts.push(`    <changefreq>${entry.changefreq}</changefreq>`);
      }

      if (entry.priority !== undefined) {
        parts.push(`    <priority>${entry.priority.toFixed(1)}</priority>`);
      }

      return `  <url>\n${parts.join('\n')}\n  </url>`;
    });

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n');
}

export function renderRobotsTxt(siteUrl: string): string {
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /account',
    'Disallow: /api/',
    '',
    `Sitemap: ${absoluteUrl('/sitemap.xml', siteUrl)}`,
    '',
  ].join('\n');
}
