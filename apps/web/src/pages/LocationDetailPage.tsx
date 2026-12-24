import { useQuery } from '@tanstack/react-query';
import { ChevronRight, MapPin } from 'lucide-react';
import { useMemo } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { PropertyCard, PropertyGridSkeleton } from '../components/property/PropertyCard';
import { Seo } from '../components/seo/Seo';
import {
  Badge,
  Breadcrumbs,
  EmptyState,
  ErrorState,
  LoadingState,
  Pagination,
  SectionHeading,
} from '../components/ui/States';
import { appConfig } from '../config/env';
import { locationDetailQuery } from '../features/locations/api';
import {
  parsePropertySearch,
  propertyListQuery,
  propertySearchHref,
} from '../features/properties/api';
import { locationTypeLabels, metaDescription } from '../lib/format';
import {
  breadcrumbStructuredData,
  placeStructuredData,
  webPageStructuredData,
  type PageMeta,
} from '../lib/seo';
import { buttonPrimary, buttonSecondary } from '../lib/styles';
import { ApiError } from '../lib/api-client';
import { NotFoundPage } from './NotFoundPage';

export function LocationDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { search } = useLocation();
  const navigate = useNavigate();

  const locationQuery = useQuery({
    ...locationDetailQuery(slug ?? ''),
    enabled: Boolean(slug),
  });

  const pageParams = useMemo(() => new URLSearchParams(search), [search]);
  const page = Math.max(1, Number(pageParams.get('page')) || 1);

  const propertyFilters = useMemo(
    () => ({
      ...parsePropertySearch(search),
      location: slug ?? '',
      page,
      limit: 9,
    }),
    [page, search, slug],
  );

  const propertiesQuery = useQuery({
    ...propertyListQuery(propertyFilters),
    enabled: Boolean(slug) && locationQuery.isSuccess,
  });

  const location = locationQuery.data;

  const meta = useMemo<PageMeta>(() => {
    if (!location) {
      const isNotFound =
        locationQuery.isError &&
        locationQuery.error instanceof ApiError &&
        locationQuery.error.status === 404;

      return {
        title: slug ? `Properties in ${slug} | LANDSADDA` : 'Location | LANDSADDA',
        description: 'Explore properties by location on LANDSADDA.',
        path: slug ? `/locations/${slug}` : '/locations',
        robots: isNotFound ? 'noindex,follow' : undefined,
        noCanonical: isNotFound,
      };
    }

    const description =
      location.seoDescription?.trim() ||
      (location.description ? metaDescription(location.description) : `Explore listed properties in ${location.name}, Telangana. Compare prices, areas and approvals on LANDSADDA.`);

    return {
      title: location.seoTitle?.trim() || `Properties in ${location.name} | LANDSADDA`,
      description,
      path: `/locations/${location.slug}`,
      image: location.featuredImageUrl ?? null,
      jsonLd: [
        breadcrumbStructuredData(
          [
            { name: 'Home', path: '/' },
            { name: 'Locations', path: '/locations' },
            { name: location.name, path: `/locations/${location.slug}` },
          ],
          appConfig.siteUrl,
        ),
        placeStructuredData(location, appConfig.siteUrl),
        webPageStructuredData(`Properties in ${location.name}`, description, `/locations/${location.slug}`, appConfig.siteUrl),
      ],
    };
  }, [location, locationQuery.error, locationQuery.isError, slug]);

  if (!slug) {
    return <NotFoundPage title="Location not found" message="The location link is incomplete." />;
  }

  if (locationQuery.isPending) {
    return (
      <>
        <Seo meta={meta} />
        <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8 lg:px-10">
          <LoadingState label="Loading location…" />
        </div>
      </>
    );
  }

  if (locationQuery.isError) {
    if (locationQuery.error instanceof ApiError && locationQuery.error.status === 404) {
      return (
        <NotFoundPage
          title="Location not found"
          message="This location is not listed on LANDSADDA. Browse all locations to find the area you need."
        />
      );
    }

    return (
      <>
        <Seo meta={meta} />
        <div className="mx-auto max-w-3xl px-5 py-14 sm:px-8 lg:px-10">
          <ErrorState
            title="Location could not be loaded"
            message="The locations API is offline or busy. Please try again in a moment."
            onRetry={() => void locationQuery.refetch()}
          />
          <div className="mt-6 text-center">
            <Link to="/locations" className={buttonPrimary}>
              Back to locations
            </Link>
          </div>
        </div>
      </>
    );
  }

  const current = locationQuery.data;
  if (!current) {
    return <NotFoundPage title="Location not found" />;
  }

  const properties = propertiesQuery.data?.items ?? [];
  const pagination = propertiesQuery.data?.pagination ?? null;

  function changePage(nextPage: number) {
    const params = new URLSearchParams();
    if (nextPage > 1) params.set('page', String(nextPage));
    const query = params.toString();
    navigate(query ? `/locations/${current.slug}?${query}` : `/locations/${current.slug}`);
  }

  const propertiesHref = propertySearchHref({
    ...parsePropertySearch(search),
    location: current.slug,
    page: undefined,
    limit: undefined,
  });

  return (
    <>
      <Seo meta={meta} />

      <section className="hero-grid relative overflow-hidden bg-navy text-white">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-gold/10 blur-3xl" aria-hidden="true" />
        <div className="relative mx-auto max-w-7xl px-5 py-12 sm:px-8 lg:px-10 lg:py-16">
          <div className="text-xs text-white/55">
            <Breadcrumbs
              items={[
                { label: 'Home', href: '/' },
                { label: 'Locations', href: '/locations' },
                { label: current.name },
              ]}
            />
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-gold/40 bg-gold/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-gold-light">
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              {locationTypeLabels[current.type]}
            </span>
            <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-semibold text-white/75">
              {current.publishedPropertyCount} {current.publishedPropertyCount === 1 ? 'property' : 'properties'}
            </span>
          </div>

          <h1 className="mt-4 max-w-3xl text-3xl font-semibold tracking-tight sm:text-4xl lg:text-5xl">
            Properties in {current.name}
          </h1>

          {current.description ? (
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/70 sm:text-base">
              {current.description}
            </p>
          ) : (
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/70 sm:text-base">
              Explore listed plots, villas and homes in {current.name}, Telangana. Compare prices, areas and approvals before you enquire.
            </p>
          )}

          {current.breadcrumbs.length > 1 ? (
            <nav aria-label="Parent locations" className="mt-6 flex flex-wrap items-center gap-1.5 text-xs text-white/60">
              {current.breadcrumbs.slice(0, -1).map((item) => (
                <span key={item.id} className="flex items-center gap-1.5">
                  <Link
                    to={`/locations/${item.slug}`}
                    className="underline-offset-4 transition-colors hover:text-white hover:underline"
                  >
                    {item.name}
                  </Link>
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              ))}
              <span className="font-medium text-white/85">{current.name}</span>
            </nav>
          ) : null}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-10 sm:px-8 lg:px-10">
        {current.children.length > 0 ? (
          <div className="mb-10">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
              Nearby areas in {current.name}
            </h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {current.children.map((child) => (
                <Link
                  key={child.id}
                  to={`/locations/${child.slug}`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-sm font-medium text-navy transition-colors hover:border-gold/60 hover:bg-canvas"
                >
                  {child.name}
                  <ChevronRight className="h-3.5 w-3.5 text-gold" aria-hidden="true" />
                </Link>
              ))}
            </div>
          </div>
        ) : null}

        <SectionHeading
          title={`Listed properties in ${current.name}`}
          description="Results include properties in this location and its active child locations."
          action={
            <Link to={propertiesHref} className={buttonSecondary}>
              Open full search
            </Link>
          }
        />

        <div className="mt-8">
          {propertiesQuery.isPending ? (
            <PropertyGridSkeleton count={6} />
          ) : propertiesQuery.isError ? (
            <ErrorState
              compact
              title="Properties could not be loaded"
              message="The property API is offline or busy. Please try again."
              onRetry={() => void propertiesQuery.refetch()}
            />
          ) : properties.length === 0 ? (
            <EmptyState
              title={`No properties listed in ${current.name} yet`}
              message="New listings are added regularly. Explore nearby areas or browse all properties in the meantime."
              action={
                <Link to="/properties" className={buttonPrimary}>
                  Browse all properties
                </Link>
              }
            />
          ) : (
            <>
              <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
                {properties.map((property) => (
                  <PropertyCard key={property.id} property={property} />
                ))}
              </div>
              <Pagination pagination={pagination} onPageChange={changePage} />
            </>
          )}
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-6 sm:flex-row sm:items-center">
          <div>
            <Badge tone="gold">Need help?</Badge>
            <h2 className="mt-2 text-lg font-semibold text-navy">Looking for a specific plot or project?</h2>
            <p className="mt-1 text-sm text-slate-600">
              Tell us your budget and preferred area. We will help you shortlist the right options.
            </p>
          </div>
          <Link to="/contact" className={buttonPrimary + ' shrink-0'}>
            Contact us
          </Link>
        </div>
      </section>
    </>
  );
}
