import { useQuery } from '@tanstack/react-query';
import { Search, X } from 'lucide-react';
import { useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { LocationCard } from '../components/cards/TaxonomyCards';
import { Seo } from '../components/seo/Seo';
import { EmptyState, ErrorState, LoadingState, PageHero, Pagination } from '../components/ui/States';
import { appConfig } from '../config/env';
import { locationListQuery } from '../features/locations/api';
import { breadcrumbStructuredData, webPageStructuredData, type PageMeta } from '../lib/seo';
import { buttonPrimary, inputClass } from '../lib/styles';

function buildLocationPath(q: string, page: number): string {
  const params = new URLSearchParams();
  if (q.trim()) params.set('q', q.trim());
  if (page > 1) params.set('page', String(page));
  const query = params.toString();
  return query ? `/locations?${query}` : '/locations';
}

export function LocationsPage() {
  const { search } = useLocation();
  const navigate = useNavigate();
  const params = useMemo(() => new URLSearchParams(search), [search]);
  const q = params.get('q')?.trim() ?? '';
  const page = Math.max(1, Number(params.get('page')) || 1);

  const query = useQuery(locationListQuery({ q: q || undefined, page, limit: 50 }));

  const meta = useMemo<PageMeta>(() => {
    const description =
      'Explore cities, mandals, localities and villages in Hyderabad and Telangana. Find properties by location on LANDSADDA.';
    return {
      title: q ? `Locations matching “${q}” | LANDSADDA` : 'Locations in Hyderabad and Telangana | LANDSADDA',
      description,
      path: buildLocationPath(q, page),
      jsonLd: [
        breadcrumbStructuredData(
          [
            { name: 'Home', path: '/' },
            { name: 'Locations', path: '/locations' },
          ],
          appConfig.siteUrl,
        ),
        webPageStructuredData('Locations', description, '/locations', appConfig.siteUrl),
      ],
    };
  }, [page, q]);

  function goTo(nextQ: string, nextPage = 1) {
    navigate(buildLocationPath(nextQ, nextPage));
  }

  const items = query.data?.items ?? [];

  return (
    <>
      <Seo meta={meta} />
      <PageHero
        eyebrow="Locations"
        title="Explore locations across Hyderabad and Telangana"
        description="From established neighbourhoods to fast-growing mandals and villages, start with the area and see what is listed there."
      >
        <form
          role="search"
          aria-label="Search locations"
          onSubmit={(event) => {
            event.preventDefault();
            const form = event.currentTarget;
            const input = form.elements.namedItem('q');
            const value = input instanceof HTMLInputElement ? input.value : '';
            goTo(value, 1);
          }}
          className="flex max-w-xl flex-col gap-2 sm:flex-row"
        >
          <label htmlFor="location-search" className="sr-only">
            Search locations
          </label>
          <input
            id="location-search"
            name="q"
            type="search"
            defaultValue={q}
            placeholder="Search city, mandal, locality or village"
            className={inputClass}
          />
          <button type="submit" className={buttonPrimary + ' bg-white text-navy hover:bg-canvas'}>
            <Search className="h-4 w-4" aria-hidden="true" />
            Search
          </button>
        </form>
      </PageHero>

      <section className="mx-auto max-w-7xl px-5 py-10 sm:px-8 lg:px-10">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-navy sm:text-2xl">
              {q ? `Locations matching “${q}”` : 'All locations'}
            </h2>
            <p className="mt-1 text-sm text-slate-600" aria-live="polite">
              {query.isPending
                ? 'Loading locations…'
                : query.isError
                  ? 'Could not load locations'
                  : `${query.data?.pagination?.total ?? items.length} ${(query.data?.pagination?.total ?? items.length) === 1 ? 'location' : 'locations'}`}
            </p>
          </div>
          {q ? (
            <button
              type="button"
              onClick={() => goTo('', 1)}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-navy hover:underline"
            >
              <X className="h-4 w-4" aria-hidden="true" />
              Clear search
            </button>
          ) : null}
        </div>

        <div className="mt-6">
          {query.isPending ? (
            <LoadingState label="Loading locations…" />
          ) : query.isError ? (
            <ErrorState
              title="Locations could not be loaded"
              message="The locations API is offline or busy. Please try again in a moment."
              onRetry={() => void query.refetch()}
            />
          ) : items.length === 0 ? (
            <EmptyState
              title={q ? 'No locations found' : 'No locations listed yet'}
              message={q ? 'Try a shorter name or check the spelling.' : 'Locations will appear here as soon as they are added.'}
              action={
                q ? (
                  <button type="button" onClick={() => goTo('', 1)} className={buttonPrimary}>
                    Show all locations
                  </button>
                ) : undefined
              }
            />
          ) : (
            <>
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {items.map((location) => (
                  <LocationCard key={location.id} location={location} />
                ))}
              </div>
              <Pagination
                pagination={query.data?.pagination ?? null}
                onPageChange={(nextPage) => goTo(q, nextPage)}
              />
            </>
          )}
        </div>
      </section>
    </>
  );
}
