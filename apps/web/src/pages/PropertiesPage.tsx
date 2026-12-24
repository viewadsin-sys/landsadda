import { useQuery } from '@tanstack/react-query';
import { RotateCcw } from 'lucide-react';
import { useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { PropertyFilters } from '../components/property/PropertyFilters';
import { PropertyCard, PropertyGridSkeleton } from '../components/property/PropertyCard';
import { Seo } from '../components/seo/Seo';
import { EmptyState, ErrorState, PageHero, Pagination } from '../components/ui/States';
import { appConfig } from '../config/env';
import {
  parsePropertySearch,
  propertyListQuery,
  propertySearchHref,
  type PropertySearchParams,
} from '../features/properties/api';
import { categoryLabels, titleCase } from '../lib/format';
import {
  breadcrumbStructuredData,
  webPageStructuredData,
  type PageMeta,
} from '../lib/seo';
import { buttonSecondary } from '../lib/styles';

function buildHeading(filters: PropertySearchParams): string {
  const parts: string[] = [];

  if (filters.category) parts.push(categoryLabels[filters.category]);
  else parts.push('Properties');

  if (filters.listingType === 'RENT') parts.push('for rent');
  else if (filters.listingType === 'SALE') parts.push('for sale');

  if (filters.location) {
    parts.push(`in ${titleCase(filters.location.replace(/-/g, ' '))}`);
  } else {
    parts.push('in Hyderabad & Telangana');
  }

  return parts.join(' ');
}

export function PropertiesPage() {
  const { search } = useLocation();
  const navigate = useNavigate();
  const filters = useMemo(() => parsePropertySearch(search), [search]);
  const query = useQuery(propertyListQuery(filters));

  const heading = buildHeading(filters);
  const canonicalPath = propertySearchHref(filters);

  const meta = useMemo<PageMeta>(() => {
    const description = `Browse ${heading}. Filter by price, area, facing, location and approval type, and compare property details on LANDSADDA.`;
    return {
      title: `${heading} | LANDSADDA`,
      description,
      path: canonicalPath,
      jsonLd: [
        breadcrumbStructuredData(
          [
            { name: 'Home', path: '/' },
            { name: 'Properties', path: '/properties' },
          ],
          appConfig.siteUrl,
        ),
        webPageStructuredData(heading, description, canonicalPath, appConfig.siteUrl),
      ],
    };
  }, [canonicalPath, heading]);

  const items = query.data?.items ?? [];
  const pagination = query.data?.pagination ?? null;

  function applyFilters(next: PropertySearchParams) {
    navigate(propertySearchHref({ ...next, page: 1 }));
  }

  function resetFilters() {
    navigate('/properties');
  }

  function changePage(page: number) {
    navigate(propertySearchHref({ ...filters, page }));
  }

  return (
    <>
      <Seo meta={meta} />
      <PageHero
        eyebrow="Property search"
        title={filters.location ? `Explore properties in ${titleCase(filters.location.replace(/-/g, ' '))}` : 'Find a property that fits your plan'}
        description="Filter by category, budget, area and approval. Every result links to full details so you can compare before you enquire."
      />

      <section className="mx-auto max-w-7xl px-5 py-10 sm:px-8 lg:px-10">
        <div className="grid gap-8 lg:grid-cols-[300px_1fr] lg:items-start">
          <aside aria-label="Property filters">
            <PropertyFilters filters={filters} onChange={applyFilters} onReset={resetFilters} />
          </aside>

          <div>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="text-xl font-semibold tracking-tight text-navy sm:text-2xl">{heading}</h2>
                <p className="mt-1 text-sm text-slate-600" aria-live="polite">
                  {query.isPending
                    ? 'Loading properties…'
                    : query.isError
                      ? 'Could not load properties'
                      : `${pagination?.total ?? items.length} ${(pagination?.total ?? items.length) === 1 ? 'property' : 'properties'} found`}
                  {pagination && pagination.totalPages > 1
                    ? ` · Page ${pagination.page} of ${pagination.totalPages}`
                    : ''}
                </p>
              </div>
              {filters.q ? (
                <p className="text-sm text-slate-500">
                  Searching for <span className="font-semibold text-navy">“{filters.q}”</span>
                </p>
              ) : null}
            </div>

            <div className="mt-6">
              {query.isPending ? (
                <PropertyGridSkeleton count={6} />
              ) : query.isError ? (
                <ErrorState
                  title="Properties could not be loaded"
                  message="The property API is offline or busy. Try again, or reset the filters to start over."
                  onRetry={() => void query.refetch()}
                />
              ) : items.length === 0 ? (
                <EmptyState
                  title="No properties match these filters"
                  message="Try a wider price range, another location or fewer filters. New listings are added regularly."
                  action={
                    <button type="button" onClick={resetFilters} className={buttonSecondary}>
                      <RotateCcw className="h-4 w-4" aria-hidden="true" />
                      Reset filters
                    </button>
                  }
                />
              ) : (
                <>
                  <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
                    {items.map((property) => (
                      <PropertyCard key={property.id} property={property} />
                    ))}
                  </div>
                  <Pagination pagination={pagination} onPageChange={changePage} />
                </>
              )}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
