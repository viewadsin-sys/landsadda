import type { PropertyCategoryValue } from '@landsadda/shared-types';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  BookOpen,
  Building2,
  CheckCircle2,
  Compass,
  House,
  LandPlot,
  Layers,
  MapPinned,
  ShieldCheck,
  Store,
  Trees,
  type LucideIcon,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { LocationCard } from '../components/cards/TaxonomyCards';
import { PropertyCard, PropertyGridSkeleton } from '../components/property/PropertyCard';
import { HeroSearch } from '../components/search/HeroSearch';
import { Seo } from '../components/seo/Seo';
import {
  EmptyState,
  ErrorState,
  SectionHeading,
} from '../components/ui/States';
import { appConfig } from '../config/env';
import { sortedBlogPosts } from '../features/blog/content';
import { featuredLocationsQuery } from '../features/locations/api';
import { featuredPropertiesQuery } from '../features/properties/api';
import { categoryLabels, formatDate } from '../lib/format';
import { DEFAULT_DESCRIPTION, DEFAULT_TITLE, organizationStructuredData, websiteStructuredData } from '../lib/seo';
import { buttonGold, buttonPrimary, buttonSecondary } from '../lib/styles';

interface CategoryCard {
  value: PropertyCategoryValue;
  blurb: string;
  icon: LucideIcon;
}

const categories: CategoryCard[] = [
  { value: 'OPEN_PLOTS', blurb: 'Ready plots in approved layouts across growing corridors.', icon: LandPlot },
  { value: 'VILLA_PLOTS', blurb: 'Gated community plots for your own villa design.', icon: House },
  { value: 'VILLAS', blurb: 'Independent homes with space, privacy and clear titles.', icon: Building2 },
  { value: 'APARTMENTS', blurb: 'Family flats near schools, offices and daily needs.', icon: Layers },
  { value: 'COMMERCIAL_PROPERTIES', blurb: 'Shops, offices and land for business use.', icon: Store },
  { value: 'AGRICULTURAL_LAND', blurb: 'Farm land and long-term land holdings in Telangana.', icon: Trees },
];

const trustPoints = [
  { icon: ShieldCheck, title: 'Approval details in one place', copy: 'Compare HMDA, DTCP and RERA listings without digging through brochures.' },
  { icon: MapPinned, title: 'Built for Hyderabad and Telangana', copy: 'Explore by city, mandal, locality or village along real growth corridors.' },
  { icon: CheckCircle2, title: 'Enquiries that reach the right team', copy: 'Send one clear enquiry and the property team gets your details.' },
];

const homeMeta = {
  title: DEFAULT_TITLE,
  description: DEFAULT_DESCRIPTION,
  path: '/',
  jsonLd: [
    organizationStructuredData(appConfig.siteUrl),
    websiteStructuredData(appConfig.siteUrl),
  ],
};

function Hero() {
  return (
    <section className="relative overflow-hidden bg-navy text-white">
      <div className="hero-grid pointer-events-none absolute inset-0 opacity-70" aria-hidden="true" />
      <div className="pointer-events-none absolute -right-32 -top-32 h-[30rem] w-[30rem] rounded-full bg-gold/15 blur-3xl" aria-hidden="true" />

      <div className="relative mx-auto max-w-7xl px-5 pb-16 pt-14 sm:px-8 sm:pb-20 sm:pt-20 lg:px-10">
        <div className="max-w-3xl">
          <p className="inline-flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.22em] text-gold-light">
            <span className="h-px w-8 bg-gold" aria-hidden="true" />
            Hyderabad &amp; Telangana real estate
          </p>
          <h1 className="mt-5 text-4xl font-semibold leading-[1.08] tracking-[-0.03em] sm:text-5xl lg:text-6xl">
            Find the right land.{' '}
            <span className="block text-gold-light">Compare with confidence.</span>
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-white/70 sm:text-lg">
            Discover open plots, villa plots, villas and apartments across Hyderabad and Telangana.
            Check locations, approvals and prices in one clear view before you invest.
          </p>
        </div>

        <div className="mt-8 max-w-5xl">
          <HeroSearch />
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-white/55">
          <span className="font-medium uppercase tracking-[0.14em] text-white/45">Popular:</span>
          {(['OPEN_PLOTS', 'VILLA_PLOTS', 'VILLAS', 'APARTMENTS'] as PropertyCategoryValue[]).map((value) => (
            <Link
              key={value}
              to={`/properties?category=${value}`}
              className="font-medium text-white/75 underline-offset-4 transition-colors hover:text-gold-light hover:underline"
            >
              {categoryLabels[value]}
            </Link>
          ))}
        </div>

        <div className="mt-12 grid gap-4 border-t border-white/10 pt-8 sm:grid-cols-3">
          {trustPoints.map(({ icon: Icon, title, copy }) => (
            <div key={title} className="flex gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-gold/30 bg-gold/10 text-gold-light">
                <Icon className="h-4.5 w-4.5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-white">{title}</h2>
                <p className="mt-1 text-sm leading-relaxed text-white/55">{copy}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Categories() {
  return (
    <section className="bg-white py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
        <SectionHeading
          eyebrow="Explore by category"
          title="What are you looking for?"
          description="Start with the property type that fits your plan. Each category opens a filtered list you can refine further."
        />

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map(({ value, blurb, icon: Icon }) => (
            <Link
              key={value}
              to={`/properties?category=${value}`}
              className="group flex items-start gap-4 rounded-2xl border border-slate-200/80 bg-canvas p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-gold/50 hover:bg-white hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-navy text-gold-light">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="flex-1">
                <h3 className="text-sm font-semibold text-navy">{categoryLabels[value]}</h3>
                <p className="mt-1 text-sm leading-relaxed text-slate-600">{blurb}</p>
              </div>
              <ArrowRight
                className="mt-1 h-4 w-4 shrink-0 text-slate-400 transition-all group-hover:translate-x-0.5 group-hover:text-gold"
                aria-hidden="true"
              />
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

function FeaturedProperties() {
  const query = useQuery(featuredPropertiesQuery(6));
  const items = query.data ?? [];

  return (
    <section className="border-y border-slate-200/70 bg-canvas py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
        <SectionHeading
          eyebrow="Featured listings"
          title="Properties selected for you"
          description="A closer look at plots, villas and homes that are ready for enquiries right now."
          action={
            <Link to="/properties" className={buttonSecondary}>
              View all properties
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          }
        />

        <div className="mt-10">
          {query.isPending ? (
            <PropertyGridSkeleton count={6} />
          ) : query.isError ? (
            <ErrorState
              compact
              title="Featured properties are not available"
              message="The property API is not reachable right now. Check the platform status or try again in a moment."
              onRetry={() => void query.refetch()}
            />
          ) : items.length === 0 ? (
            <EmptyState
              title="New listings are on the way"
              message="Published properties will appear here as soon as the team approves them. Browse all properties or check back soon."
              action={
                <Link to="/properties" className={buttonPrimary}>
                  Browse properties
                </Link>
              }
            />
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {items.map((property) => (
                <PropertyCard key={property.id} property={property} />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function FeaturedLocations() {
  const query = useQuery(featuredLocationsQuery(8));
  const items = query.data ?? [];

  if (query.isError || (!query.isPending && items.length === 0)) {
    return null;
  }

  return (
    <section className="bg-white py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
        <SectionHeading
          eyebrow="Popular locations"
          title="Explore growth corridors and neighbourhoods"
          description="Find properties in the areas people are watching, from the ORR belt to emerging mandals and villages."
          action={
            <Link to="/locations" className={buttonSecondary}>
              All locations
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          }
        />

        <div className="mt-10">
          {query.isPending ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {Array.from({ length: 4 }, (_, index) => (
                <div key={index} className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white" aria-hidden="true">
                  <div className="aspect-[16/9] animate-pulse bg-slate-200" />
                  <div className="space-y-2 p-5">
                    <div className="h-4 w-2/3 animate-pulse rounded bg-slate-200" />
                    <div className="h-3 w-full animate-pulse rounded bg-slate-100" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {items.map((location) => (
                <LocationCard key={location.id} location={location} />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function BlogPreview() {
  const posts = sortedBlogPosts().slice(0, 3);

  return (
    <section className="border-t border-slate-200/70 bg-canvas py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
        <SectionHeading
          eyebrow="LANDSADDA journal"
          title="Guides for smarter property decisions"
          description="Plain-language articles on approvals, documents, locations and buying a first plot in Telangana."
          action={
            <Link to="/blog" className={buttonSecondary}>
              Read the blog
              <BookOpen className="h-4 w-4" aria-hidden="true" />
            </Link>
          }
        />

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {posts.map((post) => (
            <article
              key={post.slug}
              className="flex h-full flex-col rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-navy/20 hover:shadow-md"
            >
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                <span className="rounded-full bg-navy/5 px-2.5 py-1 text-navy">{post.category}</span>
                <span>{post.readingMinutes} min read</span>
              </div>
              <h3 className="mt-4 text-lg font-semibold leading-snug text-navy">
                <Link to={`/blog/${post.slug}`} className="hover:underline hover:underline-offset-4">
                  {post.title}
                </Link>
              </h3>
              <p className="mt-3 flex-1 text-sm leading-relaxed text-slate-600">{post.excerpt}</p>
              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-500">
                <time dateTime={post.publishedAt}>{formatDate(post.publishedAt)}</time>
                <Link
                  to={`/blog/${post.slug}`}
                  className="inline-flex items-center gap-1.5 font-semibold text-navy hover:text-navy-800"
                >
                  Read article
                  <ArrowRight className="h-3.5 w-3.5 text-gold" aria-hidden="true" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function ClosingCta() {
  return (
    <section className="relative overflow-hidden bg-navy py-16 text-white sm:py-20">
      <div className="hero-grid pointer-events-none absolute inset-0 opacity-60" aria-hidden="true" />
      <div className="relative mx-auto flex max-w-7xl flex-col gap-6 px-5 sm:px-8 lg:flex-row lg:items-center lg:justify-between lg:px-10">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold-light">
            Not sure where to start?
          </p>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
            Tell us what you need. We will help you narrow the list.
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-white/65 sm:text-base">
            Share your budget, preferred location and timeline. The LANDSADDA team will point you
            to the listings that match your plan.
          </p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row lg:shrink-0">
          <Link to="/properties" className={buttonGold}>
            <Compass className="h-4 w-4" aria-hidden="true" />
            Start browsing
          </Link>
          <Link
            to="/contact"
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/20 px-5 py-3 text-sm font-semibold text-white transition-colors hover:border-white/40 hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-light focus-visible:ring-offset-2 focus-visible:ring-offset-navy"
          >
            Talk to us
          </Link>
        </div>
      </div>
    </section>
  );
}

export function HomePage() {
  return (
    <>
      <Seo meta={homeMeta} />
      <Hero />
      <Categories />
      <FeaturedProperties />
      <FeaturedLocations />
      <BlogPreview />
      <ClosingCta />
    </>
  );
}
