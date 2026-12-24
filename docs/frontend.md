# LANDSADDA public frontend (Sprint 6)

The public website lives in `apps/web`. It uses React 19, TypeScript, Vite, Tailwind CSS v4, React Router 7, TanStack Query 5, React Hook Form and the shared `@landsadda/validation` schemas. Next.js is not used.

## Routes

| Path | Page | Notes |
| --- | --- | --- |
| `/` | Home | Hero search, categories, featured properties, featured locations, latest blog posts and a closing call to action. |
| `/properties` | Property search | Shareable URL filters (keyword, category, listing type, location, price, area, facing, approval, featured, sort) and pagination. |
| `/properties/:slug` | Property detail | Gallery, key facts, description, amenities, specifications, location link, developer link and enquiry form. Records a view after render. |
| `/locations`, `/locations/:slug` | Locations | Searchable location list; location detail shows parent/child links, published count and listed properties. |
| `/developers`, `/developers/:slug` | Developers | Searchable developer list; profile shows contact links and published properties. |
| `/blog`, `/blog/:slug` | Blog | Editorial articles bundled in `src/features/blog/content.ts` until WordPress arrives in Sprint 7. |
| `/contact` | Contact | Contact details and a general enquiry form. |
| `/privacy-policy`, `/terms-of-use`, `/disclaimer` | Policies | Content in `src/features/policies/content.ts`; noindex is not set. |
| `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email` | Auth | React Hook Form + shared Zod schemas, API error mapping and development-code display for OTP and reset flows. |
| `/account` | Account | Protected: profile update, own enquiries, favourites (remove), recently viewed and notifications (read, read all). Uses `noindex,nofollow`. |
| `*` | 404 | In-layout not-found page with `status: 404`, `noindex,follow` and no canonical link. |

## Modules

- **API client** (`src/lib/api-client.ts`): unwraps `{ success, data, meta }`, keeps pagination metadata, attaches Bearer tokens, retries once after a 401 by calling the auth refresh handler, and maps API and network failures to `ApiError`. Server rendering uses `setServerApiBaseUrl()` to call the API directly.
- **Auth** (`src/features/auth`): token store in `localStorage` (memory fallback), `AuthProvider` restores the session with `/auth/me`, refreshes deduplicated, clears queries on login/logout, and `ProtectedRoute` keeps the first render identical on server and client.
- **Properties** (`src/features/properties/api.ts`): parses URL search params with the shared `propertySearchParamsSchema`, builds stable URLs with `serializePropertySearchQuery`, and exposes TanStack Query options for list, featured, latest and detail.
- **Enquiry form** (`src/components/enquiry/EnquiryForm.tsx`): shared `createEnquirySchema` validation, optional signed-in prefill, hidden `website` honeypot, field-level API error mapping and a success message.
- **SEO** (`src/lib/seo.ts`, `src/components/seo/Seo.tsx`): one `Seo` component per page collects `title`, `description`, canonical path, robots, image, type and JSON-LD during server rendering, and updates the document head on client navigation. Structured data builders cover `Organization`, `WebSite` (with `SearchAction`), `BreadcrumbList`, `RealEstateListing` (with `Offer` in INR), `Place`, `Organization` for developers, `WebPage` and `BlogPosting`. JSON-LD escapes `<`, `>` and `&`.
- **Formatting** (`src/lib/format.ts`): Indian price labels (`₹45 L`, `₹4.5 Cr`), full rupee grouping, area units, dates in UTC and enum label maps.

## Rendering, sitemap and robots

- **Client build:** `vite build` writes `apps/web/dist/client` (hashed assets, `index.html` template with `<!--app-head-start-->…<!--app-head-end-->`, `<!--app-html-->` and `<!--app-state-->` placeholders).
- **SSR build:** `vite build --ssr src/entry-server.tsx --outDir dist/server` writes `dist/server/entry-server.js`.
- **SSR entry** (`src/entry-server.tsx`): prefetches route data into a fresh TanStack Query client, renders with `StaticRouter` and `renderToString`, collects page meta with `MetaContext`, returns `{ html, status, head, dehydratedState }`, and exports `renderSitemapXml`, `listPrerenderPaths` and `renderRobotsTxt`.
- **Node server** (`scripts/server.mjs`): `GET`/`HEAD` requests render HTML with the collected head tags and dehydrate the query cache into `window.__QUERY_STATE__` for hydration. It serves `/assets/*` and `/favicon.svg`, generates `/robots.txt` and `/sitemap.xml`, proxies `/api/*` to `API_PROXY_TARGET` (returns a JSON `502` envelope when the API is unreachable), and returns the page status (`404` for not-found pages).
- **Prerender** (`scripts/prerender.mjs`): call after a client and server build to write static HTML for all static pages, blog posts, auth pages, API-listed properties/locations/developers, `404.html`, `robots.txt` and `sitemap.xml` into `dist/client`. It saves the untouched template to `dist/server/template.html` so the SSR server still works afterwards.
- **Client entry** (`src/entry-client.tsx`): hydrates when the root has server markup and mounts normally on a static shell. `ScrollToTop` resets scroll on route changes.
- **`sitemap.xml`** includes static pages, all blog posts and published properties, active locations and active developers from the API. Duplicate paths are removed. If the API is unreachable, static pages and blog posts are still listed.
- **`robots.txt`** allows `/`, blocks `/account` and `/api/`, and points to `/sitemap.xml`.

## Runtime configuration

| Variable | Used by | Purpose |
| --- | --- | --- |
| `VITE_API_BASE_URL` | Browser build | API base path. Default `/api/v1` (same origin). |
| `VITE_API_PROXY_TARGET` | Vite dev proxy, Node server, prerender | API origin. Default `http://localhost:4000`. |
| `API_PROXY_TARGET` | Node server, prerender | Runtime override for the API origin (used by Docker Compose: `http://api:4000`). |
| `VITE_SITE_URL` | Build | Site origin used in canonical URLs, Open Graph, JSON-LD and sitemap. Default `http://localhost:3000`. |
| `SITE_URL` | Node server, prerender | Runtime override for the site origin. Must be the public HTTPS origin in production. |
| `WEB_PORT` / `PORT` | Vite dev server / Node server | Local server port. Default `3000`; the Docker image sets `PORT=80`. |

The Node server reads the template from `dist/server/template.html` when present, otherwise `dist/client/index.html`. Run `pnpm --filter @landsadda/web build` before `pnpm --filter @landsadda/web start`. `pnpm --filter @landsadda/web dev` still runs Vite's client dev server with the `/api` proxy; server rendering is exercised by the production build and tests.

## Static hosting (Freebuff Sites)

`apps/web/dist/client` can be published as a static site after `pnpm --filter @landsadda/web prerender`. `sites.manifest.json` points to that folder with `spa: false`, so prerendered directory pages (`/properties/index.html`, `/properties/:slug/index.html`, auth pages and blog posts) are served directly and unknown routes do not fall back to the home markup. Static hosting cannot run the API or SSR dynamic routes; pages still hydrate and call `/api/v1` on the hosting origin, so the API must be reachable there for live data.

## Tests

`pnpm --filter @landsadda/web test` runs Vitest in Node (no browser or MySQL needed):

- `tests/seo.test.ts`: price/area/date formatting, metadata escaping, Open Graph/Twitter output, canonical rules, structured data builders, sitemap XML escaping and deduplication, robots.txt, blog/policy content integrity.
- `tests/property-search.test.ts`: query parsing, coercion, invalid value handling, amenity lists, stable query strings, API list paths.
- `tests/ssr.test.ts`: full server renders against a mocked API for home, property list, property detail, missing property (`404`), location detail, developers, blog, policy, contact and login; offline API fallback; account loader; sitemap with API data and offline fallback.

The build, SSR server smoke check (home, blog, 404, robots, sitemap, static asset, API proxy `502`) and prerender run were checked in the build environment without MySQL, Docker or a live API. A browser pass against a running API and real seeded data is still recommended before release.
