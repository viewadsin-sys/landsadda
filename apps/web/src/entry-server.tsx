import {
  dehydrate,
  QueryClientProvider,
  type DehydratedState,
  type QueryClient,
} from '@tanstack/react-query';
import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import App from './App';
import { MetaContext } from './components/seo/Seo';
import { appConfig, setRuntimeSiteUrl } from './config/env';
import { AuthProvider } from './features/auth/AuthProvider';
import { developerDetailQuery, developerListQuery } from './features/developers/api';
import { featuredLocationsQuery, locationDetailQuery, locationListQuery } from './features/locations/api';
import {
  featuredPropertiesQuery,
  parsePropertySearch,
  propertyDetailQuery,
  propertyListQuery,
} from './features/properties/api';
import { filterOptionsQuery } from './features/search/api';
import { setServerApiBaseUrl } from './lib/api-client';
import { createQueryClient } from './lib/query-client';
import {
  DEFAULT_DESCRIPTION,
  DEFAULT_TITLE,
  renderHeadTags,
  type PageMeta,
} from './lib/seo';

export { renderRobotsTxt } from './lib/seo';
export { listPrerenderPaths, renderSitemapXml } from './lib/sitemap';

export interface RenderOptions {
  /** Absolute API URL used by server-side data fetching, for example http://api:4000/api/v1. */
  apiBaseUrl?: string | null;
  /** Public site origin used for canonical URLs, Open Graph tags and JSON-LD. */
  siteUrl?: string;
}

export interface RenderResult {
  html: string;
  status: number;
  head: string;
  dehydratedState: DehydratedState;
}

function decodeSegment(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

async function prefetchRoute(
  queryClient: QueryClient,
  pathname: string,
  search: string,
): Promise<void> {
  const tasks: Array<Promise<unknown>> = [];
  const params = new URLSearchParams(search);
  const page = Math.max(1, Number(params.get('page')) || 1);

  if (pathname === '/') {
    tasks.push(
      queryClient.prefetchQuery(featuredPropertiesQuery(6)),
      queryClient.prefetchQuery(featuredLocationsQuery(8)),
      queryClient.prefetchQuery(filterOptionsQuery()),
    );
  } else if (pathname === '/properties') {
    tasks.push(
      queryClient.prefetchQuery(propertyListQuery(parsePropertySearch(search))),
      queryClient.prefetchQuery(filterOptionsQuery()),
    );
  } else if (pathname === '/locations') {
    tasks.push(
      queryClient.prefetchQuery(
        locationListQuery({ q: params.get('q')?.trim() || undefined, page, limit: 50 }),
      ),
    );
  } else if (pathname === '/developers') {
    tasks.push(
      queryClient.prefetchQuery(
        developerListQuery({ q: params.get('q')?.trim() || undefined, page, limit: 12 }),
      ),
    );
  } else {
    const segments = pathname.split('/').filter(Boolean);
    const [section, rawSlug] = segments;
    const slug = rawSlug ? decodeSegment(rawSlug) : '';

    if (section === 'properties' && slug) {
      tasks.push(queryClient.prefetchQuery(propertyDetailQuery(slug)));
    } else if (section === 'locations' && slug) {
      tasks.push(
        queryClient.prefetchQuery(locationDetailQuery(slug)),
        queryClient.prefetchQuery(
          propertyListQuery({
            ...parsePropertySearch(search),
            location: slug,
            page,
            limit: 9,
          }),
        ),
      );
    } else if (section === 'developers' && slug) {
      tasks.push(
        queryClient.prefetchQuery(developerDetailQuery(slug)),
        queryClient.prefetchQuery(
          propertyListQuery({
            ...parsePropertySearch(search),
            developer: slug,
            page,
            limit: 9,
          }),
        ),
      );
    }
  }

  await Promise.allSettled(tasks);
}

/** Renders one URL to HTML, head tags and a TanStack Query cache snapshot. */
export async function render(url: string, options: RenderOptions = {}): Promise<RenderResult> {
  const siteUrl = (options.siteUrl ?? appConfig.siteUrl).replace(/\/+$/, '');
  const queryClient = createQueryClient();
  const parsedUrl = new URL(url, 'http://landsadda.local');
  const location = `${parsedUrl.pathname}${parsedUrl.search}`;

  setServerApiBaseUrl(options.apiBaseUrl ?? null);
  setRuntimeSiteUrl(siteUrl);

  let meta: PageMeta | null = null;

  try {
    await prefetchRoute(queryClient, parsedUrl.pathname, parsedUrl.search);

    const markup = renderToString(
      <QueryClientProvider client={queryClient}>
        <MetaContext.Provider
          value={(next) => {
            meta = next;
          }}
        >
          <StaticRouter location={location}>
            <AuthProvider>
              <App />
            </AuthProvider>
          </StaticRouter>
        </MetaContext.Provider>
      </QueryClientProvider>,
    );

    const resolvedMeta: PageMeta = meta ?? {
      title: DEFAULT_TITLE,
      description: DEFAULT_DESCRIPTION,
      path: parsedUrl.pathname,
    };

    return {
      html: markup,
      status: resolvedMeta.status ?? 200,
      head: renderHeadTags(resolvedMeta, siteUrl),
      dehydratedState: dehydrate(queryClient),
    };
  } finally {
    setServerApiBaseUrl(null);
    setRuntimeSiteUrl(null);
  }
}
