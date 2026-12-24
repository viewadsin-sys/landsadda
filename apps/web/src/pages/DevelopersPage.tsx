import { useQuery } from '@tanstack/react-query';
import { Search, X } from 'lucide-react';
import { useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { DeveloperCard } from '../components/cards/TaxonomyCards';
import { Seo } from '../components/seo/Seo';
import { EmptyState, ErrorState, LoadingState, PageHero, Pagination } from '../components/ui/States';
import { appConfig } from '../config/env';
import { developerListQuery } from '../features/developers/api';
import { breadcrumbStructuredData, webPageStructuredData, type PageMeta } from '../lib/seo';
import { buttonPrimary, inputClass } from '../lib/styles';

function buildDeveloperPath(q: string, page: number): string {
  const params = new URLSearchParams();
  if (q.trim()) params.set('q', q.trim());
  if (page > 1) params.set('page', String(page));
  const query = params.toString();
  return query ? `/developers?${query}` : '/developers';
}

export function DevelopersPage() {
  const { search } = useLocation();
  const navigate = useNavigate();
  const params = useMemo(() => new URLSearchParams(search), [search]);
  const q = params.get('q')?.trim() ?? '';
  const page = Math.max(1, Number(params.get('page')) || 1);

  const query = useQuery(developerListQuery({ q: q || undefined, page, limit: 12 }));

  const meta = useMemo<PageMeta>(() => {
    const description =
      'Browse property developers and builders active in Hyderabad and Telangana. See their projects and listed properties on LANDSADDA.';
    return {
      title: q ? `Developers matching “${q}” | LANDSADDA` : 'Real Estate Developers in Hyderabad and Telangana | LANDSADDA',
      description,
      path: buildDeveloperPath(q, page),
      jsonLd: [
        breadcrumbStructuredData(
          [
            { name: 'Home', path: '/' },
            { name: 'Developers', path: '/developers' },
          ],
          appConfig.siteUrl,
        ),
        webPageStructuredData('Developers', description, '/developers', appConfig.siteUrl),
      ],
    };
  }, [page, q]);

  function goTo(nextQ: string, nextPage = 1) {
    navigate(buildDeveloperPath(nextQ, nextPage));
  }

  const items = query.data?.items ?? [];

  return (
    <>
      <Seo meta={meta} />
      <PageHero
        eyebrow="Developers"
        title="Discover developers and their projects"
        description="Compare developers working across Hyderabad and Telangana. Open a profile to see contact details and listed properties."
      >
        <form
          role="search"
          aria-label="Search developers"
          onSubmit={(event) => {
            event.preventDefault();
            const input = event.currentTarget.elements.namedItem('q');
            const value = input instanceof HTMLInputElement ? input.value : '';
            goTo(value, 1);
          }}
          className="flex max-w-xl flex-col gap-2 sm:flex-row"
        >
          <label htmlFor="developer-search" className="sr-only">
            Search developers
          </label>
          <input
            id="developer-search"
            name="q"
            type="search"
            defaultValue={q}
            placeholder="Search by developer name"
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
              {q ? `Developers matching “${q}”` : 'Developers on LANDSADDA'}
            </h2>
            <p className="mt-1 text-sm text-slate-600" aria-live="polite">
              {query.isPending
                ? 'Loading developers…'
                : query.isError
                  ? 'Could not load developers'
                  : `${query.data?.pagination?.total ?? items.length} ${(query.data?.pagination?.total ?? items.length) === 1 ? 'developer' : 'developers'}`}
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
            <LoadingState label="Loading developers…" />
          ) : query.isError ? (
            <ErrorState
              title="Developers could not be loaded"
              message="The developers API is offline or busy. Please try again in a moment."
              onRetry={() => void query.refetch()}
            />
          ) : items.length === 0 ? (
            <EmptyState
              title={q ? 'No developers found' : 'No developers listed yet'}
              message={q ? 'Try a shorter name or check the spelling.' : 'Developer profiles will appear here as soon as they are added.'}
              action={
                q ? (
                  <button type="button" onClick={() => goTo('', 1)} className={buttonPrimary}>
                    Show all developers
                  </button>
                ) : undefined
              }
            />
          ) : (
            <>
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((developer) => (
                  <DeveloperCard key={developer.id} developer={developer} />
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
