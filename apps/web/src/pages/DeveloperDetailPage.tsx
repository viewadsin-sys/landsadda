import { useQuery } from '@tanstack/react-query';
import { Building2, CalendarDays, MapPin } from 'lucide-react';
import { useMemo } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { DeveloperContactLinks } from '../components/cards/TaxonomyCards';
import { PropertyCard, PropertyGridSkeleton } from '../components/property/PropertyCard';
import { Seo } from '../components/seo/Seo';
import {
  Breadcrumbs,
  EmptyState,
  ErrorState,
  LoadingState,
  Pagination,
  SectionHeading,
} from '../components/ui/States';
import { appConfig } from '../config/env';
import { developerDetailQuery } from '../features/developers/api';
import {
  parsePropertySearch,
  propertyListQuery,
  propertySearchHref,
} from '../features/properties/api';
import { metaDescription } from '../lib/format';
import {
  breadcrumbStructuredData,
  developerStructuredData,
  webPageStructuredData,
  type PageMeta,
} from '../lib/seo';
import { buttonPrimary, buttonSecondary } from '../lib/styles';
import { ApiError } from '../lib/api-client';
import { NotFoundPage } from './NotFoundPage';

export function DeveloperDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { search } = useLocation();
  const navigate = useNavigate();

  const developerQuery = useQuery({
    ...developerDetailQuery(slug ?? ''),
    enabled: Boolean(slug),
  });

  const pageParams = useMemo(() => new URLSearchParams(search), [search]);
  const page = Math.max(1, Number(pageParams.get('page')) || 1);

  const propertyFilters = useMemo(
    () => ({
      ...parsePropertySearch(search),
      developer: slug ?? '',
      page,
      limit: 9,
    }),
    [page, search, slug],
  );

  const propertiesQuery = useQuery({
    ...propertyListQuery(propertyFilters),
    enabled: Boolean(slug) && developerQuery.isSuccess,
  });

  const developer = developerQuery.data;

  const meta = useMemo<PageMeta>(() => {
    if (!developer) {
      const isNotFound =
        developerQuery.isError &&
        developerQuery.error instanceof ApiError &&
        developerQuery.error.status === 404;

      return {
        title: slug ? `Developer profile | LANDSADDA` : 'Developers | LANDSADDA',
        description: 'View developer profile and listed properties on LANDSADDA.',
        path: slug ? `/developers/${slug}` : '/developers',
        robots: isNotFound ? 'noindex,follow' : undefined,
        noCanonical: isNotFound,
      };
    }

    const description =
      developer.seoDescription?.trim() ||
      (developer.description
        ? metaDescription(developer.description)
        : `View ${developer.name} projects, contact details and listed properties on LANDSADDA.`);

    return {
      title: developer.seoTitle?.trim() || `${developer.name} | Developers | LANDSADDA`,
      description,
      path: `/developers/${developer.slug}`,
      image: developer.coverImageUrl ?? developer.logoUrl ?? null,
      jsonLd: [
        breadcrumbStructuredData(
          [
            { name: 'Home', path: '/' },
            { name: 'Developers', path: '/developers' },
            { name: developer.name, path: `/developers/${developer.slug}` },
          ],
          appConfig.siteUrl,
        ),
        developerStructuredData(developer, appConfig.siteUrl),
        webPageStructuredData(developer.name, description, `/developers/${developer.slug}`, appConfig.siteUrl),
      ],
    };
  }, [developer, developerQuery.error, developerQuery.isError, slug]);

  if (!slug) {
    return <NotFoundPage title="Developer not found" message="The developer link is incomplete." />;
  }

  if (developerQuery.isPending) {
    return (
      <>
        <Seo meta={meta} />
        <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8 lg:px-10">
          <LoadingState label="Loading developer profile…" />
        </div>
      </>
    );
  }

  if (developerQuery.isError) {
    if (developerQuery.error instanceof ApiError && developerQuery.error.status === 404) {
      return (
        <NotFoundPage
          title="Developer not found"
          message="This developer profile is not available. Browse all developers to find another builder or read current property listings."
        />
      );
    }

    return (
      <>
        <Seo meta={meta} />
        <div className="mx-auto max-w-3xl px-5 py-14 sm:px-8 lg:px-10">
          <ErrorState
            title="Developer profile could not be loaded"
            message="The developers API is offline or busy. Please try again in a moment."
            onRetry={() => void developerQuery.refetch()}
          />
          <div className="mt-6 text-center">
            <Link to="/developers" className={buttonPrimary}>
              Back to developers
            </Link>
          </div>
        </div>
      </>
    );
  }

  const current = developerQuery.data;
  if (!current) {
    return <NotFoundPage title="Developer not found" />;
  }

  const properties = propertiesQuery.data?.items ?? [];
  const pagination = propertiesQuery.data?.pagination ?? null;

  function changePage(nextPage: number) {
    const params = new URLSearchParams();
    if (nextPage > 1) params.set('page', String(nextPage));
    const query = params.toString();
    navigate(query ? `/developers/${current.slug}?${query}` : `/developers/${current.slug}`);
  }

  const propertiesHref = propertySearchHref({
    ...parsePropertySearch(search),
    developer: current.slug,
    page: undefined,
    limit: undefined,
  });

  return (
    <>
      <Seo meta={meta} />

      <section className="hero-grid relative overflow-hidden bg-navy text-white">
        {current.coverImageUrl ? (
          <img
            src={current.coverImageUrl}
            alt=""
            className="absolute inset-0 h-full w-full object-cover opacity-20"
          />
        ) : null}
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-gold/10 blur-3xl" aria-hidden="true" />
        <div className="relative mx-auto max-w-7xl px-5 py-12 sm:px-8 lg:px-10 lg:py-16">
          <div className="text-xs text-white/55">
            <Breadcrumbs
              items={[
                { label: 'Home', href: '/' },
                { label: 'Developers', href: '/developers' },
                { label: current.name },
              ]}
            />
          </div>

          <div className="mt-6 flex flex-col gap-5 sm:flex-row sm:items-start">
            {current.logoUrl ? (
              <img
                src={current.logoUrl}
                alt={`${current.name} logo`}
                className="h-20 w-20 shrink-0 rounded-2xl border border-white/20 bg-white object-contain p-2"
              />
            ) : (
              <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border border-gold/40 bg-gold/10 text-3xl font-semibold text-gold-light">
                {current.name.slice(0, 1).toUpperCase()}
              </span>
            )}

            <div className="min-w-0">
              <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl lg:text-5xl">{current.name}</h1>
              <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-white/70">
                <span className="inline-flex items-center gap-1.5">
                  <Building2 className="h-4 w-4 text-gold-light" aria-hidden="true" />
                  {current.publishedPropertyCount} published {current.publishedPropertyCount === 1 ? 'property' : 'properties'}
                </span>
                {current.headquarters ? (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-4 w-4 text-gold-light" aria-hidden="true" />
                    {current.headquarters}
                  </span>
                ) : null}
                {current.foundedYear ? (
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarDays className="h-4 w-4 text-gold-light" aria-hidden="true" />
                    Since {current.foundedYear}
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          {current.description ? (
            <p className="mt-6 max-w-3xl whitespace-pre-line text-sm leading-relaxed text-white/70 sm:text-base">
              {current.description}
            </p>
          ) : (
            <p className="mt-6 max-w-3xl text-sm leading-relaxed text-white/70 sm:text-base">
              {current.name} is listed as a property developer on LANDSADDA. Explore listed properties and contact details below.
            </p>
          )}

          <div className="mt-6 [&_a]:text-gold-light [&_a:hover]:text-white [&_div]:text-white/70">
            <DeveloperContactLinks
              websiteUrl={current.websiteUrl}
              email={current.email}
              phone={current.phone}
            />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-10 sm:px-8 lg:px-10">
        <SectionHeading
          title={`Properties by ${current.name}`}
          description="Published listings linked to this developer."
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
              title="No published properties from this developer yet"
              message="New projects and listings are added regularly. Browse all properties in the meantime."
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
      </section>
    </>
  );
}
