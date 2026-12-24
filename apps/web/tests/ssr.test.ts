import type {
  DeveloperDetail,
  DeveloperSummary,
  LocationDetail,
  LocationSummary,
  PropertyDetail,
  PropertySummary,
  SearchFilterOptions,
} from '@landsadda/shared-types';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, renderRobotsTxt, renderSitemapXml } from '../src/entry-server';

const SITE_URL = 'https://landsadda.test';
const API_BASE_URL = 'https://api.landsadda.test/api/v1';
const NOW = '2026-12-20T09:00:00.000Z';

const propertySummary: PropertySummary = {
  id: '11111111-1111-4111-8111-111111111111',
  title: 'Gated Villa Plot in Shadnagar',
  slug: 'gated-villa-plot-shadnagar',
  category: 'VILLA_PLOTS',
  listingType: 'SALE',
  status: 'PUBLISHED',
  price: 45_00_000,
  pricePerSqYard: 22_500,
  area: 200,
  areaUnit: 'SQ_YARD',
  address: 'Survey 112, Shadnagar Mandal',
  propertyType: { id: 'pt-1', name: 'Villa Plot', slug: 'villa-plots' },
  location: { id: 'loc-1', name: 'Shadnagar', slug: 'shadnagar' },
  developer: { id: 'dev-1', name: 'Sri Balaji Developers', slug: 'sri-balaji' },
  isFeatured: true,
  primaryImage: {
    id: 'img-1',
    url: 'https://cdn.example/plot.jpg',
    altText: 'Villa plot layout',
    caption: 'Layout view',
    width: 1200,
    height: 800,
    isPrimary: true,
    sortOrder: 0,
  },
  publishedAt: NOW,
  createdAt: NOW,
  updatedAt: NOW,
};

const propertyDetail: PropertyDetail = {
  ...propertySummary,
  description: 'A west-facing villa plot in a gated layout with clear road access and HMDA approval.',
  propertyTypeId: 'pt-1',
  locationId: 'loc-1',
  developerId: 'dev-1',
  latitude: 17.069,
  longitude: 78.2,
  facing: 'WEST',
  approvalType: 'HMDA',
  reraNumber: 'P02400001234',
  videoUrl: null,
  seoTitle: null,
  seoDescription: null,
  rejectionReason: null,
  submittedAt: NOW,
  approvedAt: NOW,
  rejectedAt: null,
  soldOrRentedAt: null,
  createdBy: null,
  assignedAgent: null,
  images: [
    propertySummary.primaryImage!,
    {
      id: 'img-2',
      url: 'https://cdn.example/plot-2.jpg',
      altText: null,
      caption: null,
      width: null,
      height: null,
      isPrimary: false,
      sortOrder: 1,
    },
  ],
  amenities: [
    { id: 'am-1', name: 'Gated community', slug: 'gated-community', icon: null },
    { id: 'am-2', name: 'Water supply', slug: 'water-supply', icon: null },
  ],
  specifications: [{ id: 'sp-1', name: 'Road width', value: '40 ft', sortOrder: 0 }],
};

const locationSummary: LocationSummary = {
  id: 'loc-1',
  parentId: null,
  name: 'Shadnagar',
  slug: 'shadnagar',
  type: 'MANDAL',
  description: 'A growing corridor along the southern belt of Hyderabad.',
  featuredImageUrl: null,
  latitude: null,
  longitude: null,
  isFeatured: true,
  isActive: true,
  seoTitle: null,
  seoDescription: null,
  createdAt: NOW,
  updatedAt: NOW,
};

const locationDetail: LocationDetail = {
  ...locationSummary,
  breadcrumbs: [{ id: 'loc-1', name: 'Shadnagar', slug: 'shadnagar', type: 'MANDAL' }],
  children: [{ id: 'loc-2', name: 'Kadthal', slug: 'kadthal', type: 'VILLAGE', isFeatured: true, isActive: true }],
  publishedPropertyCount: 1,
};

const developerSummary: DeveloperSummary = {
  id: 'dev-1',
  name: 'Sri Balaji Developers',
  slug: 'sri-balaji',
  description: 'Plotted layouts and villas in Telangana since 2010.',
  logoUrl: null,
  coverImageUrl: null,
  websiteUrl: 'https://sribalaji.example',
  email: 'sales@sribalaji.example',
  phone: '9876543210',
  foundedYear: 2010,
  headquarters: 'Hyderabad',
  isFeatured: true,
  isActive: true,
  seoTitle: null,
  seoDescription: null,
  createdAt: NOW,
  updatedAt: NOW,
};

const developerDetail: DeveloperDetail = {
  ...developerSummary,
  publishedPropertyCount: 1,
};

const filters: SearchFilterOptions = {
  categories: [{ value: 'OPEN_PLOTS', label: 'Open Plots' }],
  listingTypes: [{ value: 'SALE', label: 'For Sale' }],
  facings: [{ value: 'EAST', label: 'East' }],
  approvalTypes: [{ value: 'HMDA', label: 'HMDA' }],
  sortOptions: [{ value: 'newest', label: 'Newest first' }],
  propertyTypes: [{ id: 'pt-1', name: 'Villa Plot', slug: 'villa-plots', category: 'VILLA_PLOTS' }],
  locations: [{ id: 'loc-1', name: 'Shadnagar', slug: 'shadnagar', type: 'MANDAL', parentId: null }],
  amenities: [{ id: 'am-1', name: 'Gated community', slug: 'gated-community', icon: null, category: null }],
  priceRange: { min: 10_00_000, max: 2_00_00_000 },
  areaRange: { min: 100, max: 2000 },
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function ok(data: unknown, pagination?: Record<string, unknown>): Response {
  return jsonResponse({
    success: true,
    data,
    meta: {
      requestId: 'test-request',
      timestamp: NOW,
      ...(pagination ? { pagination } : {}),
    },
  });
}

function fail(status: number, code: string, message: string): Response {
  return jsonResponse(
    {
      success: false,
      error: { code, message },
      meta: { requestId: 'test-request', timestamp: NOW },
    },
    status,
  );
}

const pagination = {
  page: 1,
  limit: 12,
  total: 1,
  totalPages: 1,
  hasNextPage: false,
  hasPreviousPage: false,
};

function mockApi() {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const raw = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    const url = new URL(raw);
    const path = url.pathname;

    if (path === '/api/v1/search/filters') return ok(filters);
    if (path === '/api/v1/properties/featured') return ok([propertySummary]);
    if (path === '/api/v1/properties/latest') return ok([propertySummary]);
    if (path === '/api/v1/properties') return ok([propertySummary], pagination);
    if (path === '/api/v1/properties/gated-villa-plot-shadnagar') return ok(propertyDetail);
    if (path === '/api/v1/properties/missing') return fail(404, 'PROPERTY_NOT_FOUND', 'Property not found.');
    if (path === '/api/v1/locations/featured') return ok([locationSummary]);
    if (path === '/api/v1/locations/shadnagar') return ok(locationDetail);
    if (path === '/api/v1/locations/missing') return fail(404, 'LOCATION_NOT_FOUND', 'Location not found.');
    if (path === '/api/v1/locations') return ok([locationSummary], { ...pagination, limit: 50 });
    if (path === '/api/v1/developers/sri-balaji') return ok(developerDetail);
    if (path === '/api/v1/developers/missing') return fail(404, 'DEVELOPER_NOT_FOUND', 'Developer not found.');
    if (path === '/api/v1/developers') return ok([developerSummary], pagination);

    return fail(404, 'NOT_FOUND', `Unhandled test path: ${path}`);
  });

  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function ssr(url: string) {
  return render(url, { apiBaseUrl: API_BASE_URL, siteUrl: SITE_URL });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('server-side rendering', () => {
  it('renders the homepage with metadata, structured data and API content', async () => {
    mockApi();
    const result = await ssr('/');

    expect(result.status).toBe(200);
    expect(result.head).toContain('<title>LANDSADDA | Find. Compare. Invest.</title>');
    expect(result.head).toContain('<link rel="canonical" href="https://landsadda.test/" />');
    expect(result.head).toContain('"@type":"Organization"');
    expect(result.head).toContain('"@type":"WebSite"');

    expect(result.html).toContain('Find the right land.');
    expect(result.html).toContain('Gated Villa Plot in Shadnagar');
    expect(result.html).toContain('Shadnagar');
    expect(result.html).toContain('Properties selected for you');
    expect(result.html).toContain('Explore growth corridors and neighbourhoods');
    expect(Object.keys(result.dehydratedState.queries).length).toBeGreaterThan(0);
  });

  it('renders the filtered properties page and query state', async () => {
    mockApi();
    const result = await ssr('/properties?category=OPEN_PLOTS&sort=price_asc&page=2');

    expect(result.status).toBe(200);
    expect(result.head).toContain('<title>Open Plots in Hyderabad &amp; Telangana | LANDSADDA</title>');
    expect(result.head).toContain('rel="canonical" href="https://landsadda.test/properties?category=OPEN_PLOTS&amp;sort=price_asc&amp;page=2"');
    expect(result.head).toContain('"@type":"BreadcrumbList"');
    expect(result.html).toContain('Gated Villa Plot in Shadnagar');
    expect(result.html).toContain('1 property found');
    expect(result.head).toContain('<meta name="description" content="Browse Open Plots in Hyderabad');
  });

  it('renders a property detail page with RealEstateListing data', async () => {
    mockApi();
    const result = await ssr('/properties/gated-villa-plot-shadnagar');

    expect(result.status).toBe(200);
    expect(result.head).toContain('<title>Gated Villa Plot in Shadnagar | LANDSADDA</title>');
    expect(result.head).toContain('"@type":"RealEstateListing"');
    expect(result.head).toContain('"price":4500000');
    expect(result.head).toContain('"priceCurrency":"INR"');
    expect(result.head).toContain('https://cdn.example/plot.jpg');
    expect(result.html).toContain('HMDA');
    expect(result.html).toContain('P02400001234');
    expect(result.html).toContain('Gated community');
    expect(result.html).toContain('id="enquiry-name"');
  });

  it('returns a 404 status and noindex metadata for a missing property', async () => {
    mockApi();
    const result = await ssr('/properties/missing');

    expect(result.status).toBe(404);
    expect(result.head).toContain('Property not found | LANDSADDA');
    expect(result.head).toContain('<meta name="robots" content="noindex,follow" />');
    expect(result.head).not.toContain('rel="canonical"');
    expect(result.html).toContain('Property not found');
  });

  it('renders a location detail page with Place data and its properties', async () => {
    mockApi();
    const result = await ssr('/locations/shadnagar');

    expect(result.status).toBe(200);
    expect(result.head).toContain('<title>Properties in Shadnagar | LANDSADDA</title>');
    expect(result.head).toContain('"@type":"Place"');
    expect(result.head).toContain('rel="canonical" href="https://landsadda.test/locations/shadnagar"');
    expect(result.html).toContain('Listed properties in');
    expect(result.html).toContain('Kadthal');
    expect(result.html).toContain('Gated Villa Plot in Shadnagar');
    expect(result.html).toContain('Gated Villa Plot in Shadnagar');
  });

  it('renders the locations index', async () => {
    mockApi();
    const result = await ssr('/locations');

    expect(result.status).toBe(200);
    expect(result.head).toContain('<title>Locations in Hyderabad and Telangana | LANDSADDA</title>');
    expect(result.html).toContain('All locations');
    expect(result.html).toContain('Shadnagar');
  });

  it('renders a developer profile with Organization data and properties', async () => {
    mockApi();
    const result = await ssr('/developers/sri-balaji');

    expect(result.status).toBe(200);
    expect(result.head).toContain('<title>Sri Balaji Developers | Developers | LANDSADDA</title>');
    expect(result.head).toContain('"@type":"Organization"');
    expect(result.head).toContain('https://sribalaji.example');
    expect(result.html).toContain('Properties by Sri Balaji Developers');
    expect(result.html).toContain('Gated Villa Plot in Shadnagar');
  });

  it('renders the developers index', async () => {
    mockApi();
    const result = await ssr('/developers');

    expect(result.status).toBe(200);
    expect(result.head).toContain('Real Estate Developers in Hyderabad and Telangana | LANDSADDA');
    expect(result.html).toContain('Sri Balaji Developers');
  });

  it('renders blog, policy, contact and auth pages', async () => {
    mockApi();

    const blog = await ssr('/blog');
    expect(blog.status).toBe(200);
    expect(blog.head).toContain('LANDSADDA Blog');
    expect(blog.html).toContain('Guides for confident property decisions');

    const post = await ssr('/blog/hmda-dtcp-rera-approvals-explained');
    expect(post.status).toBe(200);
    expect(post.head).toContain('"@type":"BlogPosting"');
    expect(post.head).toContain('<meta property="og:type" content="article" />');
    expect(post.head).toContain('https://landsadda.test/blog/hmda-dtcp-rera-approvals-explained');
    expect(post.html).toContain('HMDA, DTCP and RERA approvals');

    const policy = await ssr('/privacy-policy');
    expect(policy.status).toBe(200);
    expect(policy.head).toContain('<title>Privacy Policy | LANDSADDA</title>');
    expect(policy.html).toContain('Information we collect');

    const contact = await ssr('/contact');
    expect(contact.status).toBe(200);
    expect(contact.head).toContain('<title>Contact LANDSADDA | Property Enquiries and Support</title>');
    expect(contact.html).toContain('Send us a message');
    expect(contact.html).toContain('hello@landsadda.com');

    const login = await ssr('/login');
    expect(login.status).toBe(200);
    expect(login.head).toContain('<meta name="robots" content="noindex,follow" />');
    expect(login.html).toContain('Welcome back');

    const missingPost = await ssr('/blog/not-a-real-post');
    expect(missingPost.status).toBe(404);
    expect(missingPost.html).toContain('Article not found');
  });

  it('renders the in-layout 404 page for unknown URLs', async () => {
    mockApi();
    const result = await ssr('/does-not-exist');

    expect(result.status).toBe(404);
    expect(result.head).toContain('Page not found | LANDSADDA');
    expect(result.head).toContain('<meta name="robots" content="noindex,follow" />');
    expect(result.head).not.toContain('rel="canonical"');
    expect(result.html).toContain('This page is not on the map');
    expect(result.html).toContain('Browse properties');
  });

  it('keeps the page shell usable when the API is offline', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('fetch failed');
      }),
    );

    const home = await ssr('/');
    expect(home.status).toBe(200);
    expect(home.head).toContain('<title>LANDSADDA | Find. Compare. Invest.</title>');
    expect(home.html).toContain('Find the right land.');
    expect(home.html).toContain('Featured properties are not available');

    const properties = await ssr('/properties');
    expect(properties.status).toBe(200);
    expect(properties.html).toContain('Properties could not be loaded');

    const blog = await ssr('/blog');
    expect(blog.status).toBe(200);
    expect(blog.html).toContain('Guides for confident property decisions');
  });

  it('renders an account loader for private routes without a session', async () => {
    mockApi();
    const result = await ssr('/account');

    expect(result.status).toBe(200);
    expect(result.head).toContain('My account | LANDSADDA');
    expect(result.head).toContain('<meta name="robots" content="noindex,nofollow" />');
    expect(result.html).toContain('Checking your session');
  });
});

describe('sitemap and robots generation', () => {
  it('adds static pages, blog posts and API content to the sitemap', async () => {
    mockApi();
    const xml = await renderSitemapXml(SITE_URL, API_BASE_URL);

    expect(xml).toContain('<loc>https://landsadda.test/</loc>');
    expect(xml).toContain('<loc>https://landsadda.test/properties</loc>');
    expect(xml).toContain('<loc>https://landsadda.test/properties/gated-villa-plot-shadnagar</loc>');
    expect(xml).toContain('<loc>https://landsadda.test/locations/shadnagar</loc>');
    expect(xml).toContain('<loc>https://landsadda.test/developers/sri-balaji</loc>');
    expect(xml).toContain('<loc>https://landsadda.test/blog/hmda-dtcp-rera-approvals-explained</loc>');
    expect(xml).toContain('<loc>https://landsadda.test/privacy-policy</loc>');
    expect(xml).not.toContain('/account');
    expect(xml).not.toContain('/login');
  });

  it('falls back to static sitemap entries when the API is unreachable', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('fetch failed');
      }),
    );

    const xml = await renderSitemapXml(SITE_URL, API_BASE_URL);
    expect(xml).toContain('<loc>https://landsadda.test/</loc>');
    expect(xml).toContain('<loc>https://landsadda.test/blog</loc>');
    expect(xml).toContain('<loc>https://landsadda.test/contact</loc>');
    expect(xml).not.toContain('/api/');
  });

  it('renders robots.txt with the sitemap URL', () => {
    const robots = renderRobotsTxt(SITE_URL);
    expect(robots).toContain('Sitemap: https://landsadda.test/sitemap.xml');
    expect(robots).toContain('Disallow: /account');
  });
});
