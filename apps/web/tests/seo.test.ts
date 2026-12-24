import { describe, expect, it } from 'vitest';
import { BLOG_POSTS } from '../src/features/blog/content';
import { POLICIES } from '../src/features/policies/content';
import {
  formatArea,
  formatDate,
  formatPrice,
  metaDescription,
  truncate,
} from '../src/lib/format';
import {
  absoluteUrl,
  articleStructuredData,
  brandTitle,
  breadcrumbStructuredData,
  buildSitemapXml,
  developerStructuredData,
  organizationStructuredData,
  renderHeadTags,
  renderRobotsTxt,
  resolveMeta,
  safeJson,
  websiteStructuredData,
  type PageMeta,
} from '../src/lib/seo';

const SITE = 'https://landsadda.test';

describe('format helpers', () => {
  it('formats Indian prices in lakh and crore', () => {
    expect(formatPrice(45_00_000)).toBe('₹45 L');
    expect(formatPrice(4_50_00_000)).toBe('₹4.5 Cr');
    expect(formatPrice(12_34_567)).toBe('₹12.35 L');
    expect(formatPrice(85_000)).toBe('₹85,000');
    expect(formatPrice(Number.NaN)).toBe('₹0');
  });

  it('formats area and dates', () => {
    expect(formatArea(200, 'SQ_YARD')).toBe('200 sq yd');
    expect(formatArea(1200, 'SQ_FT')).toBe('1,200 sq ft');
    expect(formatDate('2026-12-24T10:00:00.000Z')).toBe('24 Dec 2026');
    expect(formatDate(null)).toBe('—');
  });

  it('truncates text and builds meta descriptions', () => {
    expect(truncate('Hello world', 8)).toBe('Hello w…');
    expect(truncate('Short', 20)).toBe('Short');
    const long = 'This is a long sentence about plots and approvals in Telangana. '.repeat(5);
    const result = metaDescription(long, 100);
    expect(result.length).toBeLessThanOrEqual(101);
    expect(result.endsWith('…')).toBe(true);
  });
});

describe('metadata rendering', () => {
  it('resolves defaults and canonical URLs', () => {
    const resolved = resolveMeta({ title: brandTitle('Properties'), description: 'Find plots.', path: '/properties' }, SITE);
    expect(resolved.title).toBe('Properties | LANDSADDA');
    expect(resolved.canonical).toBe('https://landsadda.test/properties');
    expect(resolved.robots).toBe('index,follow');
    expect(brandTitle('LANDSADDA Journal')).toBe('LANDSADDA Journal');
    expect(absoluteUrl('https://cdn.example/image.jpg', SITE)).toBe('https://cdn.example/image.jpg');
  });

  it('removes the canonical link when noCanonical is set', () => {
    const resolved = resolveMeta({ title: 'Not found', description: 'Missing', path: '/missing', noCanonical: true, robots: 'noindex,follow', status: 404 }, SITE);
    expect(resolved.canonical).toBeNull();
    expect(resolved.status).toBe(404);
    expect(resolved.robots).toBe('noindex,follow');
  });

  it('renders escaped head tags with Open Graph, Twitter and JSON-LD', () => {
    const meta: PageMeta = {
      title: 'Plots & villas "near" <Hyderabad> | LANDSADDA',
      description: 'Compare plots & villas in Hyderabad.',
      path: '/properties?category=OPEN_PLOTS',
      image: 'https://cdn.example/image.jpg',
      type: 'article',
      jsonLd: [organizationStructuredData(SITE)],
    };
    const head = renderHeadTags(meta, SITE);

    expect(head).toContain('<title>Plots &amp; villas &quot;near&quot; &lt;Hyderabad&gt; | LANDSADDA</title>');
    expect(head).toContain('<meta name="description" content="Compare plots &amp; villas in Hyderabad." />');
    expect(head).toContain('<link rel="canonical" href="https://landsadda.test/properties?category=OPEN_PLOTS" />');
    expect(head).toContain('<meta property="og:type" content="article" />');
    expect(head).toContain('<meta property="og:image" content="https://cdn.example/image.jpg" />');
    expect(head).toContain('<meta name="twitter:card" content="summary_large_image" />');
    expect(head).toContain('<script type="application/ld+json">');
    expect(head).toContain('"@type":"Organization"');
    // JSON-LD must not allow a closing script tag from content.
    expect(safeJson({ text: '</script><script>alert(1)</script>' })).not.toContain('</script>');
  });

  it('renders default robots and canonical when meta is basic', () => {
    const head = renderHeadTags({ title: 'Contact | LANDSADDA', description: 'Contact us.', path: '/contact' }, SITE);
    expect(head).toContain('<meta name="robots" content="index,follow" />');
    expect(head).toContain('<meta name="twitter:card" content="summary" />');
    expect(head).not.toContain('og:image');
    expect(head).toContain('<meta property="og:url" content="https://landsadda.test/contact" />');
  });
});

describe('structured data builders', () => {
  it('builds organization, website and breadcrumb data', () => {
    const org = organizationStructuredData(SITE);
    expect(org['@type']).toBe('Organization');
    expect(org.url).toBe('https://landsadda.test/');

    const site = websiteStructuredData(SITE);
    expect(site['@type']).toBe('WebSite');
    expect(JSON.stringify(site)).toContain('https://landsadda.test/properties?q={search_term_string}');

    const crumbs = breadcrumbStructuredData(
      [
        { name: 'Home', path: '/' },
        { name: 'Properties', path: '/properties' },
      ],
      SITE,
    );
    expect(crumbs['@type']).toBe('BreadcrumbList');
    expect(crumbs.itemListElement).toEqual([
      { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://landsadda.test/' },
      { '@type': 'ListItem', position: 2, name: 'Properties', item: 'https://landsadda.test/properties' },
    ]);
  });

  it('builds article and developer data', () => {
    const post = BLOG_POSTS[0]!;
    const article = articleStructuredData(post, SITE);
    expect(article['@type']).toBe('BlogPosting');
    expect(article.url).toBe(`https://landsadda.test/blog/${post.slug}`);
    expect(article.datePublished).toBe(post.publishedAt);
    expect((article.author as { name: string }).name).toBe('LANDSADDA');

    const developer = developerStructuredData(
      {
        id: 'dev-1',
        name: 'Sri Balaji Developers',
        slug: 'sri-balaji',
        description: 'Plotted layouts in Telangana.',
        logoUrl: 'https://cdn.example/logo.png',
        coverImageUrl: null,
        websiteUrl: 'https://example.com',
        email: 'sales@example.com',
        phone: '9876543210',
        foundedYear: 2010,
        headquarters: 'Hyderabad',
        isFeatured: true,
        isActive: true,
        seoTitle: null,
        seoDescription: null,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
        publishedPropertyCount: 3,
      },
      SITE,
    );
    expect(developer['@type']).toBe('Organization');
    expect(developer.sameAs).toEqual(['https://example.com']);
    expect((developer.address as { streetAddress: string }).streetAddress).toBe('Hyderabad');
  });
});

describe('sitemap and robots', () => {
  it('builds a sitemap and removes duplicates', () => {
    const xml = buildSitemapXml(
      [
        { path: '/', changefreq: 'daily', priority: 1 },
        { path: '/properties/demo&plot', lastmod: '2026-12-01T10:00:00.000Z', priority: 0.8 },
        { path: '/', changefreq: 'weekly' },
      ],
      SITE,
    );

    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xml).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
    expect(xml.match(/<loc>https:\/\/landsadda\.test\/<\/loc>/g)).toHaveLength(1);
    expect(xml).toContain('<loc>https://landsadda.test/properties/demo&amp;plot</loc>');
    expect(xml).toContain('<lastmod>2026-12-01</lastmod>');
    expect(xml).toContain('<changefreq>daily</changefreq>');
    expect(xml).toContain('<priority>1.0</priority>');
    expect(xml).toContain('</urlset>');
  });

  it('renders robots.txt with private paths blocked', () => {
    const robots = renderRobotsTxt(SITE);
    expect(robots).toContain('User-agent: *');
    expect(robots).toContain('Allow: /');
    expect(robots).toContain('Disallow: /account');
    expect(robots).toContain('Disallow: /api/');
    expect(robots).toContain('Sitemap: https://landsadda.test/sitemap.xml');
  });
});

describe('static editorial content', () => {
  it('has unique blog slugs and policy slugs', () => {
    expect(new Set(BLOG_POSTS.map((post) => post.slug)).size).toBe(BLOG_POSTS.length);
    expect(new Set(POLICIES.map((policy) => policy.slug)).size).toBe(POLICIES.length);
    expect(POLICIES.map((policy) => policy.slug).sort()).toEqual([
      'disclaimer',
      'privacy-policy',
      'terms-of-use',
    ]);
    for (const post of BLOG_POSTS) {
      expect(post.sections.length).toBeGreaterThan(2);
      expect(post.excerpt.length).toBeGreaterThan(40);
    }
  });
});
