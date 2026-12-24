# LANDSADDA

**Find. Compare. Invest.**

LANDSADDA is a premium real estate discovery platform for Hyderabad and Telangana. This repository is a pnpm monorepo and currently contains **Sprint 1: Project Foundation and Configuration**, **Sprint 2: Authentication and User Management**, **Sprint 3: Property Management** (CRUD, approval workflow, public read API, Cloudinary media uploads, favorites and saved searches), **Sprint 4: Locations, Search and Filters** (hierarchical location CRUD and SEO pages, developer endpoints, advanced property search, autocomplete and shareable search URLs), **Sprint 5: Enquiries and Lead Management** (public enquiry form with spam protection, lead assignment, follow-ups, status tracking, property view tracking and notifications) and **Sprint 6: Public React Frontend** (full homepage, property, location and developer pages, enquiry form, auth and account pages, blog, policies, SSR/prerendering, sitemap, robots and structured data).

> Sprints 1–6 deliver a working base, secure identity, property management, locations, search, enquiries, lead APIs and the public React website. The admin and agent dashboards, WordPress blog integration and production deployment work are built in later sprints. See [Roadmap](#roadmap) and [docs/frontend.md](docs/frontend.md).

---

## What Sprint 1 includes

- **Monorepo:** pnpm workspaces with `apps/web`, `apps/api`, `apps/wordpress` (reserved) and shared packages `packages/shared-types` and `packages/validation`.
- **Web:** React 19, TypeScript, Vite, Tailwind CSS v4, React Router, TanStack Query and React Hook Form. Sprint 6 turns the foundation app into the full public website with SSR and prerendering (see [Sprint 6 adds](#sprint-6-adds) and [docs/frontend.md](docs/frontend.md)).
- **API:** Node.js, Express 5, TypeScript, versioned REST prefix (`/api/v1`), Zod-powered environment validation, structured logs, Helmet security headers, CORS allow-list, rate limiting, request ids and one error envelope.
- **Database:** MySQL 8 with Prisma ORM 6. The initial schema defines 25 tables with enums, foreign keys, unique constraints, indexes, timestamps, soft deletion where useful, and `DECIMAL` for prices and area.
- **Migration:** an initial SQL migration is committed and can be applied with `prisma migrate deploy`.
- **Seed:** development-only reference data (roles, property types, locations, amenities, settings, home SEO) and an optional development super admin.
- **Docker:** multi-stage Dockerfiles for the API and web app, and a `docker-compose.yml` with MySQL 8.4, Redis 7.4, the API and a web container. In Sprint 6 the web container runs the Node SSR server, which proxies `/api` to the API service.
- **Health checks:** liveness and readiness endpoints, plus automated API tests and a web Docker health check on `/robots.txt`.
- **Docs:** this README and [docs/api.md](docs/api.md).

### Sprint 2 adds

- **Registration and login:** `POST /api/v1/auth/register` and `POST /api/v1/auth/login` with Zod validation, bcrypt password hashing (`BCRYPT_ROUNDS`, default 12) and a stricter auth rate limit. Login for an unknown email runs bcrypt against a dummy hash built with the same `BCRYPT_ROUNDS`, so response time matches the wrong-password path.
- **Sessions:** short-lived JWT access tokens (HS256, default 15 minutes) plus opaque refresh tokens stored only as HMAC hashes.
- **Refresh-token rotation and reuse detection:** each refresh revokes the old token and issues a new one in the same family. Reusing a revoked token revokes the whole family. Logout closes the family.
- **Roles and permissions:** RBAC middleware (`authenticate`, `requirePermission`), permissions loaded from the database on every request, `GET /api/v1/auth/me` and Super Admin `GET /api/v1/roles`.
- **Profile:** `GET /api/v1/users/me`, `PATCH /api/v1/users/me` (with agent-only fields) and `PUT /api/v1/users/me/password` (revokes all sessions).
- **Password recovery:** `POST /api/v1/auth/forgot-password` and `POST /api/v1/auth/reset-password`. Codes are six digits, hashed in the database, valid for 10 minutes by default, single use, and locked after five wrong tries. A reset revokes all sessions. The endpoints return the same response for known and unknown emails.
- **OTP verification:** `POST /api/v1/auth/otp/request` and `POST /api/v1/auth/otp/verify` support email verification, phone verification and passwordless login by email or SMS code. Verifying an email activates a `PENDING_VERIFICATION` account.
- **Delivery in development:** no email or SMS provider is connected yet. The code is handed to a delivery adapter. Outside production the API also returns `devCode` in the response so local flows work. In production `devCode` is never returned and the code is not logged.
- **Audit logs:** register, login, OTP login, logout, refresh-token reuse, OTP requests, email and phone verification, password reset request, password reset, profile update and password change are written to `audit_logs`.
- **Tests:** 40 auth, OTP and password-recovery HTTP tests using an in-memory identity repository; full suite is 50 tests.

Not in Sprint 2: a real email or SMS provider (codes are logged in development and returned as `devCode` outside production), CSRF cookies for browser sessions, and admin user management screens.

### Sprint 3 adds

- **Property CRUD:** `POST /properties`, `PATCH /properties/:id`, soft `DELETE /properties/:id` and `GET /properties/id/:id` for management views. Category mirrors the property type. Slugs are generated from the title and kept unique.
- **Approval workflow:** `submit`, `approve`, `reject` (with reason), `publish`, `assign` to an active agent, and `status` changes to `SOLD`, `RENTED` or `ARCHIVED`. Invalid steps return `409 INVALID_STATUS_TRANSITION`.
- **Public read API:** `GET /properties` with filters (`q`, category, listing type, type, location, price range, area range, facing, approval type, featured), sorting and pagination in `meta.pagination`; `GET /properties/featured`; `GET /properties/latest`; `GET /properties/:slug` returns published properties only.
- **RBAC:** permissions for create, read, update, update assigned, delete, submit, approve and publish. Assigned agents can read and edit assigned properties only in editable statuses. Only active users with the `agent` role can be assigned.
- **Media uploads (Cloudinary):** `POST /properties/:id/images` accepts JPEG, PNG or WebP files up to 5 MB; the first image becomes primary, `isPrimary=true` switches primary, and deleting the primary promotes the next image. `POST /properties/:id/documents` accepts PDF, DOC, DOCX, JPEG, PNG or WebP files up to 10 MB with a title and document type; documents are private by default. `GET /properties/:id/documents` lists them for management and `GET /properties/:id/documents/:documentId/download` returns a 5-minute signed Cloudinary URL for private documents, or the direct URL for public documents. `DELETE` routes remove the Cloudinary asset and the row. The API checks size, declared MIME type and file signature. Without Cloudinary keys, upload and private download return `503 MEDIA_NOT_CONFIGURED`; Cloudinary failures return `502 MEDIA_STORAGE_ERROR`.
- **Favorites:** `GET /users/me/favorites` lists the caller's favorited published properties with pagination, `POST /users/me/favorites` adds one (idempotent; only published properties can be added), and `DELETE /users/me/favorites/:propertyId` removes one. Requires `favorites.manage`.
- **Saved searches:** `GET/POST /users/me/saved-searches`, `GET/PATCH/DELETE /users/me/saved-searches/:id` and `GET /users/me/saved-searches/:id/results`. Filters are validated strictly and stored as JSON. Results use the public property list (published only) with pagination. Each user can keep up to 50 saved searches. Requires `saved_searches.manage`. `alertEnabled` is stored for later notification work.
- **Validation and relations:** Zod checks for every field, maximum list sizes, unique specification names, latitude/longitude pairs, active property types, and clear `400` errors for invalid property type, location, developer, amenity or agent ids. Amenities and specifications can be replaced on update.
- **Tests:** 18 property HTTP tests with an in-memory repository, 22 repository-level tests for the Prisma property repository with a mocked Prisma client, an optional live SQL integration test (`test:mysql`) that runs when `MYSQL_TEST_DATABASE_URL` is set, 16 HTTP/service tests for media, favorites and saved searches with a fake media storage, 9 repository tests for the new Prisma repositories with a mocked Prisma client, and 5 Cloudinary adapter tests with a mocked SDK. At the end of Sprint 3 the default suite had 121 tests; Sprint 4 adds 37 more (see below). The 2 live MySQL tests are skipped unless `MYSQL_TEST_DATABASE_URL` is set.

Not included in Sprint 3: property view tracking and the enquiry/recently-viewed user endpoints (later sprints), and database migration changes (the media, favorites and saved_searches tables were already in the initial migration).

### Sprint 4 adds

- **Locations:** public `GET /locations` (type, parent, parentId, featured, q, pagination), `GET /locations/featured`, `GET /locations/tree` and `GET /locations/:slug`. A location page returns SEO title and description, root-to-location breadcrumbs, active children and the published property count for the location and its child locations. Management endpoints (`POST`, `PATCH`, `DELETE /locations` and `GET /locations/id/:id`) require `taxonomies.manage`. Hierarchy rules: a `COUNTRY` is a root, every other type needs a parent of a higher level, levels may be skipped, and moves cannot create cycles. Slugs come from the name (unique, with `-2`, `-3` suffixes) or an explicit unique slug. A location cannot be deleted while it has children or non-deleted properties. Soft-deleted and inactive locations are hidden from public endpoints.
- **Developers:** public `GET /developers` and `GET /developers/:slug` (active developers, published property count); management `GET /developers/id/:id`, `POST`, `PATCH` and soft `DELETE /developers/:id` with `taxonomies.manage`. A developer with non-deleted properties cannot be deleted.
- **Advanced property search:** `GET /properties` accepts slug filters: `location` (includes active child locations, so `location=hyderabad` includes Shadnagar and Kadthal), `type`, `developer` and `amenities` (comma-separated, a property must have all). `q` now matches every word across title, address, description, location name, developer name and property type name. New sorts: `oldest`, `price_per_sq_yard_asc`, `price_per_sq_yard_desc`. Conflicting pairs (`locationId` + `location`, `propertyTypeId` + `type`) return `422`. An unknown but well-formed slug returns an empty `200` list. Saved searches accept and run the new filters.
- **Search helpers:** `GET /search/autocomplete?q=&limit=` returns active location suggestions with a hierarchy path and published property suggestions. `GET /search/filters` returns option lists with labels, active property types, active locations, amenities and the published price and area ranges.
- **Shareable search URLs:** the validation package exports `serializePropertySearchQuery`, which builds a stable query string from readable search filters, joins amenity slugs with commas, encodes values and drops defaults. Equal searches get the same URL.
- **Tests and docs:** 7 location HTTP tests, 5 developer HTTP tests, 11 search/filter/URL tests, 7 location and developer repository tests with a mocked Prisma client, 6 more property repository tests and 1 more saved search test. The default suite is now 158 tests; the 2 live MySQL tests are skipped unless `MYSQL_TEST_DATABASE_URL` is set.
- **No database changes:** the `locations` and `developers` tables were already in the initial migration, so no new migration or seed change was needed.

### Sprint 5 adds

- **Public enquiry form:** `POST /enquiries` works for anonymous visitors and signed-in users (the enquiry is linked to `userId`). `propertyId` is optional and must be a published property. Each enquiry creates one lead (`NEW`, priority `MEDIUM`) in the same step. Responses return the enquiry id, lead id and contact details; IP hashes and user agents are stored but never returned.
- **Spam protection:** a `website` honeypot field (`400 SPAM_DETECTED`), a per-IP enquiry rate limit (`ENQUIRY_RATE_LIMIT_MAX` per `ENQUIRY_RATE_LIMIT_WINDOW_MS`, default 10 per 10 minutes, `429 RATE_LIMITED`) and duplicate suppression for the same email or phone and property inside `ENQUIRY_DUPLICATE_WINDOW_MINUTES` (default 10, `409 DUPLICATE_ENQUIRY`).
- **Visitor endpoints:** `GET /users/me/enquiries` lists the caller's enquiries with property summary and lead status; `POST /properties/:id/views` records anonymous or signed-in views (published properties only); `GET /users/me/recently-viewed` lists the latest view per published property, newest first, without duplicates.
- **Admin enquiries and leads:** `GET /admin/enquiries` (filters: multi-word `q`, status, source, propertyId, from, to), `GET /admin/enquiries/:id` (full enquiry, contact, property, user, lead and activities), `POST /admin/enquiries/:id/assign` (assign to an active agent, change priority or unassign) and `GET /admin/leads` / `GET /admin/leads/:id` with status, priority, agent, unassigned, property, date and search filters. All require `leads.read`; assignment requires `leads.assign`.
- **Lead workflow:** `PATCH /admin/leads/:id/status` applies allowed status transitions (`NEW` → `CONTACTED`/`FOLLOW_UP`/`CLOSED`, etc.), copies the status to the enquiry, sets `convertedAt` and `closedAt`, adds a `STATUS_CHANGE` activity and writes `lead.status_changed`. Invalid steps return `409 INVALID_STATUS_TRANSITION`. `POST /admin/leads/:id/activities` adds follow-up notes, calls, emails, WhatsApp messages, meetings, site visits and follow-ups with optional due and completion times.
- **Agent workspace:** `GET /agent/leads`, `GET /agent/leads/:id` and `POST /agent/leads/:id/activities` use `leads.read.assigned` and `leads.update.assigned`. Agents only see and update leads assigned to themselves; any other lead returns `404 LEAD_NOT_FOUND`.
- **Notifications:** a new enquiry creates an `ENQUIRY_RECEIVED` notification for active users who can read leads (`leads.read` or `*`). Assignment creates an `ENQUIRY_ASSIGNED` notification for the agent. `GET /users/me/notifications`, `PATCH /users/me/notifications/:id/read` and `POST /users/me/notifications/read-all` read and update the signed-in user's inbox only.
- **Tests and docs:** 11 HTTP tests with in-memory repositories and 8 Prisma repository tests with a mocked client cover enquiry creation, spam protection, duplicate windows, own/admin/agent lists, assignment, status transitions, activities, property views, recently viewed and notifications. At the end of Sprint 5 the default API suite was 177 tests; the 2 live MySQL tests are skipped unless `MYSQL_TEST_DATABASE_URL` is set. Sprint 6 adds 32 web tests (209 tests in total across the workspace).
- **No database changes:** the `enquiries`, `leads`, `enquiry_activities`, `property_views` and `notifications` tables and the lead permissions were already in the initial migration and seed.

Not in Sprint 5: real-time push, email or SMS delivery for notifications (alerts are stored in the `notifications` table and read through the API), agent property and profile endpoints, and dashboard screens (Sprint 7).

### Sprint 6 adds

- **Full public website:** responsive layout with header, mobile menu, footer, homepage hero search, categories, featured properties, featured locations, latest blog posts and call to action. All pages share the LANDSADDA navy and gold theme.
- **Property pages:** `/properties` with URL-driven filters (keyword, category, listing type, location, price range, area range, facing, approval type, featured, sort), pagination and empty/error/loading states; `/properties/:slug` with image gallery, key facts, description, amenities, specifications, map link, developer link, view tracking and an enquiry form.
- **Locations and developers:** `/locations` and `/locations/:slug` (search, parent/child links, published count, listed properties); `/developers` and `/developers/:slug` (search, profile, contact links, published properties).
- **Enquiry form:** shared `createEnquirySchema` validation, signed-in prefill, hidden `website` honeypot, API error mapping and success feedback. Used on property detail and contact pages.
- **Auth and account:** login, register, forgot password, reset password and email verification pages using shared Zod schemas and API error mapping; token store with automatic refresh retry; protected `/account` with profile update, own enquiries, favourites (remove), recently viewed and notifications (read, read all). Auth and account pages are `noindex`.
- **Blog and policies:** `/blog` and `/blog/:slug` with four bundled editorial guides, plus `/privacy-policy`, `/terms-of-use` and `/disclaimer`. The blog uses built-in content in Sprint 6; WordPress feeds it in Sprint 7.
- **SEO:** per-page title, description, robots, canonical, Open Graph and Twitter tags, plus JSON-LD for `Organization`, `WebSite` with `SearchAction`, `BreadcrumbList`, `RealEstateListing` with `Offer`, `Place`, developer `Organization`, `WebPage` and `BlogPosting`. 404 pages return HTTP `404`, `noindex,follow` and no canonical.
- **SSR and prerendering:** `src/entry-server.tsx` prefetches route data, renders with React Router `StaticRouter`, collects page metadata and dehydrates the TanStack Query cache for hydration. `scripts/server.mjs` is the Node SSR server (HTML rendering, static assets, `/sitemap.xml`, `/robots.txt` and `/api/*` proxy with a JSON `502` envelope when the API is down). `scripts/prerender.mjs` writes static HTML for all static, blog, auth and API-listed detail routes plus `404.html`, `robots.txt` and `sitemap.xml` for static hosting. Next.js is not used.
- **Sitemap and robots:** `/sitemap.xml` includes static pages, blog posts and published properties, active locations and active developers from the API (static fallback when the API is unreachable). `/robots.txt` allows `/`, blocks `/account` and `/api/` and points to the sitemap.
- **Docker:** the web image now runs the Node SSR server on port 80 instead of Nginx; Compose sets `API_PROXY_TARGET=http://api:4000` and `SITE_URL` for the web service. `apps/web/nginx.conf` is removed.
- **Tests and docs:** 32 web Vitest tests cover SEO/formatting, structured data, sitemap and robots, URL search helpers and full SSR renders against a mocked API (including `404`, offline API fallback, blog, policies, auth and account shell). See [docs/frontend.md](docs/frontend.md).

Not in Sprint 6: WordPress blog integration (blog content is bundled editorial content until Sprint 7), admin and agent dashboards, a saved-search management screen, a comparison tool, and password-change UI on the account page (the API endpoint exists). No real email or SMS delivery is connected yet; development reset and verification flows show the returned `devCode`.

### Scope note for earlier sprints

The Sprint 1 foundation homepage and platform status card have been replaced by the full public website in Sprint 6. The health endpoints and `features/health` client code remain available for the future dashboards. Authentication, property CRUD, search, enquiries and media uploads are delivered as described above; admin/agent dashboards and WordPress integration are still to come.

### Rendering strategy for public pages

The product keeps React, React Router and TanStack Query and adds a Vite SSR/prerender layer. `pnpm --filter @landsadda/web build` builds the client bundle to `dist/client` and the SSR bundle to `dist/server`; `pnpm --filter @landsadda/web start` runs the Node SSR server. `pnpm --filter @landsadda/web prerender` writes static HTML, `robots.txt` and `sitemap.xml` for static hosting such as Freebuff Sites. Per-page meta, canonical URLs, Open Graph tags and JSON-LD are generated from the rendered page data.

---

## Repository layout

```text
.
├── apps/
│   ├── api/
│   │   ├── prisma/
│   │   │   ├── migrations/20261221000000_init/migration.sql
│   │   │   ├── migrations/migration_lock.toml
│   │   │   ├── schema.prisma
│   │   │   └── seed.ts
│   │   ├── src/
│   │   │   ├── config/          app-info.ts, env.ts, logger.ts
│   │   │   ├── lib/             prisma.ts, redis.ts
│   │   │   ├── middleware/      error-handler.ts, rate-limit.ts, request-context.ts
│   │   │   ├── modules/         health, auth, users, roles, properties,
│   │   │   │                    media, favorites, saved-searches,
│   │   │   │                    locations, developers, search, leads,
│   │   │   │                    views, notifications
│   │   │   ├── types/           express.d.ts
│   │   │   ├── utils/           api-response.ts, app-error.ts, async-handler.ts
│   │   │   ├── app.ts
│   │   │   └── server.ts
│   │   ├── tests/               health, auth, otp, properties, media,
│   │   │                        favorites, saved-searches, locations,
│   │   │                        developers, search, leads and repository tests
│   │   ├── Dockerfile
│   │   ├── docker-entrypoint.sh
│   │   └── package.json
│   ├── web/
│   │   ├── public/favicon.svg
│   │   ├── scripts/             server.mjs (Node SSR server), prerender.mjs
│   │   ├── src/
│   │   │   ├── components/      auth, brand, cards, enquiry, layout, property,
│   │   │   │                    search, seo, ui
│   │   │   ├── config/env.ts
│   │   │   ├── features/        account, auth, blog, developers, enquiries,
│   │   │   │                    health, locations, policies, properties, search
│   │   │   ├── lib/             api-client, format, form-errors, query-client, seo,
│   │   │   │                    sitemap, styles
│   │   │   ├── pages/           home, properties, property detail, locations,
│   │   │   │                    location detail, developers, developer detail, blog,
│   │   │   │                    blog post, contact, policies, auth, account, 404
│   │   │   ├── App.tsx, entry-client.tsx, entry-server.tsx, index.css
│   │   ├── tests/               seo.test.ts, property-search.test.ts, ssr.test.ts
│   │   ├── Dockerfile, vite.config.ts, vitest.config.ts, index.html
│   │   └── package.json
│   └── wordpress/README.md      reserved for Sprint 7
├── packages/
│   ├── shared-types/            API envelopes and contracts
│   └── validation/              shared Zod schemas (auth, properties, enquiries, search)
├── docs/api.md
├── docs/frontend.md
├── docker-compose.yml
├── .env.example
├── package.json
└── pnpm-workspace.yaml
```

Code is organised by feature/module. The API health module is the template for future modules: **routes → controller → service → repository**, with types and validation separate.

### Request flow

**Local development**

```text
Browser :3000  →  Vite dev server  →  /api/* proxy  →  Express API :4000  →  Prisma  →  MySQL :3306
                                                         └───────────────  Redis :6379 (optional)
```

**Docker Compose**

```text
Browser :3000  →  web container (Node SSR server)
                    ├── /*       → server-rendered React HTML + static assets
                    ├── /api/*   → api container :4000  →  MySQL :3306 + Redis :6379
                    └── SSR data → api container :4000
```

The browser always calls the API on the same origin. This avoids CORS in normal use and prepares the app for first-party cookies and CSRF protection.

---

## Prerequisites

- **Node.js** 20 or newer (developed on Node 24).
- **pnpm** 9.15.4 (pinned in `packageManager`). Enable it with `corepack enable`, or install it with `npm install -g pnpm@9.15.4`.
- **MySQL 8** — easiest through Docker, or a local MySQL 8 server.
- **Redis 7** — optional for local development; required by the Docker Compose stack.
- **Docker Engine / Docker Desktop** with Compose v2 — needed for the full Docker workflow.

---

## Quick start: local development

### 1. Install dependencies and create the environment file

```bash
corepack enable          # if pnpm is not already on your PATH
cp .env.example .env      # Windows PowerShell: Copy-Item .env.example .env
pnpm install
```

Edit `.env` and replace every `change-me` value — especially `MYSQL_PASSWORD`, `MYSQL_ROOT_PASSWORD`, `DATABASE_URL` (must use the same password) and `SEED_ADMIN_PASSWORD` (minimum 12 characters).

`pnpm install` generates the Prisma client through the API package's `postinstall` hook and builds the shared packages.

### 2. Start MySQL and Redis

Using Docker (recommended):

```bash
docker compose up -d mysql redis
```

Or use your own MySQL 8 instance. Create the database and user:

```sql
CREATE DATABASE landsadda CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE USER 'landsadda'@'%' IDENTIFIED BY 'replace-with-the-password-from-your-env';
GRANT ALL PRIVILEGES ON landsadda.* TO 'landsadda'@'%';
FLUSH PRIVILEGES;
```

Make sure `DATABASE_URL` in `.env` points to that database. If you are not running Redis, leave `REDIS_URL=` empty; the readiness check then reports Redis as `skipped`.

### 3. Apply the database migration

```bash
pnpm db:migrate          # prisma migrate dev (local development)
# or
pnpm db:migrate:deploy   # applies committed migrations without prompting (CI/staging/production)
```

The committed migration is `apps/api/prisma/migrations/20261221000000_init/migration.sql` and creates all 25 tables.

### 4. Seed development reference data (optional but recommended)

```bash
pnpm db:seed
```

This loads:

- Roles: Super Admin, Admin, Manager, Agent, User (with permission arrays).
- Property categories/types: Open Plots, Villa Plots, Villas, Apartments, Commercial Properties, Agricultural Land.
- Locations: India → Telangana → Hyderabad → Shadnagar → Rameshwaram, Kadthal; plus Ibrahimpatnam and Ghatkesar.
- 17 amenities, 7 public site settings, home SEO metadata with Organization structured data.
- A development **Super Admin** when `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` are set.

The seed refuses to run when `NODE_ENV=production`. It does not load sample properties or fake listings.

### 5. Start both apps

```bash
pnpm dev
```

- Website: [http://localhost:3000](http://localhost:3000)
- API: [http://localhost:4000](http://localhost:4000)
- Liveness: [http://localhost:4000/api/v1/health](http://localhost:4000/api/v1/health)
- Readiness: [http://localhost:4000/api/v1/health/ready](http://localhost:4000/api/v1/health/ready)

Open the website. The homepage loads featured properties and locations from the API. With no published properties, the featured section shows an empty-state message; with published properties it shows cards. Property, location and developer pages work from the same API, and `/api/v1/health` reports the API, MySQL and Redis state.

Useful individual commands:

```bash
pnpm dev:api             # API only
pnpm dev:web             # web only (Vite client dev server with /api proxy)
pnpm db:studio           # Prisma Studio
pnpm db:validate         # validate Prisma schema
pnpm db:generate         # regenerate Prisma client after schema edits
pnpm --filter @landsadda/web build     # client + SSR bundles
pnpm --filter @landsadda/web start     # Node SSR server (after build)
pnpm --filter @landsadda/web prerender # static HTML, robots.txt, sitemap.xml
pnpm --filter @landsadda/web test      # web Vitest suite
```

`pnpm dev` serves the client-rendered Vite app for fast development. To test server rendering locally, build and start the Node SSR server instead: `pnpm --filter @landsadda/web build && API_PROXY_TARGET=http://localhost:4000 pnpm --filter @landsadda/web start` (default port 3000, override with `PORT`).

---

## Docker Compose: full local stack

```bash
cp .env.example .env     # then edit secrets
docker compose up --build -d
docker compose ps
```

| Service | Container port | Host port (default) | Notes |
| --- | --- | --- | --- |
| `web` | 80 | 3000 | Node SSR server renders React pages, serves static assets and proxies `/api/` to `api:4000` |
| `api` | 4000 | 4000 | Entrypoint runs `prisma migrate deploy`, then starts the API |
| `mysql` | 3306 | 3306 | MySQL 8.4, data in the `mysql_data` volume |
| `redis` | 6379 | 6379 | Redis 7.4 with AOF persistence, data in `redis_data` |

Open [http://localhost:3000](http://localhost:3000). The homepage loads featured properties and locations through the web container's API proxy. With the seed data only (no published properties), the featured section shows an empty-state message; after publishing properties it shows cards. The web container health check fetches `/robots.txt`.

Seed the Docker database after the API is healthy:

```bash
docker compose exec -w /app/apps/api api ./node_modules/.bin/tsx prisma/seed.ts
```

The `api` service receives `SEED_ADMIN_*` from your root `.env`. Docker Compose uses development mode by default (`NODE_ENV` from `.env`); the seed is blocked if you set `NODE_ENV=production`.

Useful commands:

```bash
docker compose logs -f api          # API logs
docker compose logs -f web          # web SSR server logs
docker compose down                 # stop, keep database volumes
docker compose down -v              # stop and delete database + Redis volumes
```

> The Dockerfiles and Compose file were written for this sprint but could not be executed in the build environment (no Docker daemon available there). Run the commands above on a machine with Docker and check `docker compose ps` and the readiness endpoint before relying on them.

---

## Environment variables

All secrets live in the root `.env` (git-ignored). `.env.example` is the template. The API reads the root `.env` in local development; Docker injects variables directly.

| Variable | Default / example | Used by | Purpose |
| --- | --- | --- | --- |
| `NODE_ENV` | `development` | API, seed | `development`, `test` or `production`. |
| `LOG_LEVEL` | `debug` | API | Pino log level: `fatal` … `trace`, or `silent`. |
| `API_PORT` | `4000` | API, Compose | Port the Express server listens on. |
| `API_PREFIX` | `/api/v1` | API | Versioned route prefix; must match `/api/vN`. |
| `CORS_ORIGINS` | `http://localhost:3000` | API | Comma-separated browser origins allowed to call the API directly. |
| `RATE_LIMIT_WINDOW_MS` | `900000` | API | Rate-limit window in milliseconds. |
| `RATE_LIMIT_MAX` | `300` | API | Maximum API requests per IP per window. |
| `AUTH_RATE_LIMIT_WINDOW_MS` | `900000` | API | Window for the stricter auth rate limit in milliseconds. |
| `AUTH_RATE_LIMIT_MAX` | `20` | API | Maximum requests per IP per window for register, login, refresh and logout. |
| `ENQUIRY_RATE_LIMIT_WINDOW_MS` | `600000` | API | Window for the public enquiry form rate limit in milliseconds. |
| `ENQUIRY_RATE_LIMIT_MAX` | `10` | API | Maximum enquiries per IP per window. |
| `ENQUIRY_DUPLICATE_WINDOW_MINUTES` | `10` | API | Same contact + same property inside this window returns `409 DUPLICATE_ENQUIRY`. |
| `WEB_PORT` | `3000` | Vite, Compose | Vite dev/preview port and host port for the web container. |
| `VITE_API_BASE_URL` | `/api/v1` | Web | Base path the browser uses for API calls. Keep same-origin in production. |
| `VITE_API_PROXY_TARGET` | `http://localhost:4000` | Vite dev server, Node SSR server, prerender | API origin used for `/api` proxying and server-side data fetching. |
| `API_PROXY_TARGET` | `http://api:4000` (Compose) | Node SSR server, prerender | Optional runtime override for the API origin. Compose sets it to the API service. |
| `VITE_SITE_URL` | `http://localhost:3000` | Web build | Public origin used in canonical URLs, Open Graph tags, JSON-LD and `sitemap.xml`. Set to the production HTTPS origin. |
| `SITE_URL` | `http://localhost:3000` | Node SSR server, prerender | Runtime override for the public site origin. |
| `MYSQL_DATABASE` | `landsadda` | MySQL, Compose | Database name. |
| `MYSQL_USER` | `landsadda` | MySQL, Compose | Application database user. |
| `MYSQL_PASSWORD` | change me | MySQL, Compose | Application database password. |
| `MYSQL_ROOT_PASSWORD` | change me | MySQL container | Root password for the local MySQL container. |
| `MYSQL_PORT` | `3306` | Compose | Host port mapped to MySQL. |
| `DATABASE_URL` | `mysql://landsadda:…@localhost:3306/landsadda` | Prisma, API | Connection string for local (non-Compose) API runs. Compose builds its own URL with host `mysql`. |
| `REDIS_PORT` | `6379` | Compose | Host port mapped to Redis. |
| `REDIS_URL` | `redis://localhost:6379` | API | Leave empty to skip Redis. Compose sets `redis://redis:6379`. |
| `JWT_ACCESS_SECRET` | change me | API | HS256 key for access tokens. Minimum 32 characters. Generate with `openssl rand -hex 32`. |
| `JWT_REFRESH_SECRET` | change me | API | Key used to hash refresh tokens before storage. Minimum 32 characters. |
| `JWT_ACCESS_TTL_SECONDS` | `900` | API | Access-token lifetime in seconds (60–86400). |
| `JWT_REFRESH_TTL_DAYS` | `30` | API | Refresh-token lifetime in days (1–365). |
| `BCRYPT_ROUNDS` | `12` | API | bcrypt cost factor (4–15). Tests use 4 for speed. |
| `OTP_TTL_SECONDS` | `600` | API | Lifetime of OTP and password-reset codes in seconds (60–3600). |
| `OTP_MAX_ATTEMPTS` | `5` | API | Wrong-code attempts allowed before a code is locked (1–10). |
| `CLOUDINARY_CLOUD_NAME` | empty | API | Cloudinary cloud name. Set with the API key and secret to enable media uploads. |
| `CLOUDINARY_API_KEY` | empty | API | Cloudinary API key. |
| `CLOUDINARY_API_SECRET` | empty | API | Cloudinary API secret. Never expose it to the browser. |
| `CLOUDINARY_FOLDER` | `landsadda` | API | Root Cloudinary folder for property images and documents. |
| `SEED_ADMIN_NAME` | `Landsadda Admin` | Seed | Display name for the development super admin. |
| `SEED_ADMIN_EMAIL` | `admin@landsadda.local` | Seed | Login email for the development super admin. |
| `SEED_ADMIN_PASSWORD` | change me | Seed | Minimum 12 characters. Never use this account or password in production. |

Media uploads are disabled when the three Cloudinary keys are empty; upload, delete and private-document download endpoints then return `503 MEDIA_NOT_CONFIGURED`. Set all three keys together. Reserved for later sprints: `WORDPRESS_API_URL`.

> If your database password contains URL-reserved characters (`@`, `:`, `/`, `#`, `%`), percent-encode them in `DATABASE_URL`, or use a local password made of letters, numbers and safe symbols.

---

## Database

The Prisma schema is at `apps/api/prisma/schema.prisma`. MySQL table and column names are snake_case via `@@map` / `@map`; Prisma models and TypeScript fields are camelCase.

### Tables (25)

| Group | Tables |
| --- | --- |
| Identity and access | `users`, `roles`, `user_roles`, `refresh_tokens`, `otp_verifications` |
| Property taxonomy and places | `property_types`, `locations`, `developers` |
| Properties | `properties`, `property_images`, `property_documents`, `property_specifications`, `amenities`, `property_amenities` |
| Enquiries and leads | `enquiries`, `leads`, `enquiry_activities` |
| Engagement | `favorites`, `property_views`, `saved_searches`, `notifications` |
| CMS, SEO and settings | `seo_metadata`, `banners`, `site_settings` |
| Security and auditing | `audit_logs` |

### Design decisions

- **UUID primary keys** (`CHAR(36)`) for domain records; join tables use composite primary keys (`user_roles`, `property_amenities`, `favorites`).
- **Money and area are `DECIMAL`**, never float: `price` and `pricePerSqYard` are `DECIMAL(14,2)`; `area` is `DECIMAL(14,2)`; coordinates are `DECIMAL(10,7)`.
- **Soft deletion** via `deletedAt` on `users`, `properties`, `locations` and `developers`. List queries in later sprints must filter `deletedAt: null`.
- **Property workflow** is modelled in `PropertyStatus`: `DRAFT` → `PENDING_APPROVAL` → `APPROVED` / `REJECTED` → `PUBLISHED` → `SOLD` / `RENTED`; `ARCHIVED` is available for retired records.
- **Category mirror:** `properties.category` mirrors `property_types.category` for direct filtering. Property services must keep the pair in sync.
- **Hierarchy:** `locations.parentId` is a self-referencing foreign key. Deleting a parent with children is restricted.
- **Enquiry vs lead:** an `Enquiry` records the visitor's message and source; its `Lead` (one-to-one) carries assignment, priority, status and follow-up `EnquiryActivity` records. Lead statuses match the brief: `NEW`, `CONTACTED`, `FOLLOW_UP`, `INTERESTED`, `CONVERTED`, `CLOSED`.
- **SEO metadata** is polymorphic (`entityType` + optional `entityId` + unique `entityType` + `slug`), so homepage, property, location, developer, page and blog records share one table. Blog SEO is later stored/read through WordPress. `entityId` is a soft reference because one table serves several entity types.
- **Private documents:** `property_documents.isPublic` defaults to `false`. Legal documents must never be exposed by public endpoints.
- **Refresh tokens** are stored as hashes with a `familyId`, expiry and revocation timestamp; the refresh rotation logic arrives in Sprint 2.
- **Indexes** cover foreign keys, publication/filter combinations, slugs, statuses, `deletedAt` and timestamps used for ordering.

### Migrations and seed

```bash
pnpm db:migrate            # create/apply migrations in development
pnpm db:migrate:deploy     # apply committed migrations in CI/staging/production
pnpm db:validate           # validate schema.prisma
pnpm db:seed               # development reference data + admin
pnpm db:studio             # browse data
```

The initial migration was generated from the schema with `prisma migrate diff` and is committed, so a fresh environment can apply it without creating a new migration. After changing `schema.prisma`, run `pnpm db:migrate -- --name <change_name>` (or `pnpm --filter @landsadda/api exec dotenv -e ../../.env -- prisma migrate dev --name <change_name>`) and commit the new migration.

WordPress will use a **separate** database in Sprint 7; no WordPress tables are added to this schema.

---

## API

Base URL: `http://localhost:4000/api/v1` locally, `https://api.landsadda.com/api/v1` in the target production setup.

Full endpoint and envelope documentation: **[docs/api.md](docs/api.md)**.

Summary of live endpoints:

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/v1/health` (alias `/health`) | Liveness — API process only, no dependency calls. |
| `GET` | `/api/v1/health/ready` (alias `/health/ready`) | Readiness — checks MySQL and (when configured) Redis. Returns `503` when not ready. |
| `GET` | `/` | Unversioned service discovery document. |
| `POST` | `/api/v1/auth/register` | Create a user account with the `user` role and start a session. |
| `POST` | `/api/v1/auth/login` | Sign in and receive an access token and refresh token. |
| `POST` | `/api/v1/auth/refresh` | Rotate the refresh token and receive a new token pair. |
| `POST` | `/api/v1/auth/logout` | Revoke the refresh-token family. Idempotent. |
| `GET` | `/api/v1/auth/me` | Current user with roles and permissions. Requires a Bearer access token. |
| `GET` | `/api/v1/roles` | List roles and permissions. Requires the `roles.manage` permission. |
| `GET` | `/api/v1/users/me` | Read the current profile. Requires `profile.read`. |
| `PATCH` | `/api/v1/users/me` | Update the current profile. Requires `profile.update`. |
| `PUT` | `/api/v1/users/me/password` | Change the password and revoke all sessions. Requires `profile.update`. |
| `POST` | `/api/v1/auth/forgot-password` | Request a password-reset code by email. Generic response for unknown emails. |
| `POST` | `/api/v1/auth/reset-password` | Set a new password with a reset code. Revokes all sessions. |
| `POST` | `/api/v1/auth/otp/request` | Request an email or SMS code for email verification, phone verification or login. |
| `POST` | `/api/v1/auth/otp/verify` | Verify a code. Login purpose returns a full session with tokens. |
| `GET` | `/api/v1/properties` | Public list of published properties with filters, sort and pagination. |
| `GET` | `/api/v1/properties/featured` | Public list of featured published properties. |
| `GET` | `/api/v1/properties/latest` | Public list of newest published properties. |
| `GET` | `/api/v1/properties/:slug` | Public detail of a published property. |
| `GET` | `/api/v1/properties/id/:id` | Management view of any property. Requires read permission or assignment. |
| `POST` | `/api/v1/properties` | Create a draft property. Requires `properties.create`. |
| `PATCH` | `/api/v1/properties/:id` | Update a property. Requires `properties.update` or assignment. |
| `DELETE` | `/api/v1/properties/:id` | Soft delete a draft, rejected or archived property. Requires `properties.delete`. |
| `POST` | `/api/v1/properties/:id/submit` | Submit for approval. Requires `properties.submit` or assignment. |
| `POST` | `/api/v1/properties/:id/approve` | Approve a pending property. Requires `properties.approve`. |
| `POST` | `/api/v1/properties/:id/reject` | Reject a pending property with a reason. Requires `properties.approve`. |
| `POST` | `/api/v1/properties/:id/publish` | Publish an approved property. Requires `properties.publish`. |
| `POST` | `/api/v1/properties/:id/status` | Mark a property sold, rented or archived. Requires `properties.update`. |
| `POST` | `/api/v1/properties/:id/assign` | Assign or unassign an agent. Requires `properties.update`. |
| `POST` | `/api/v1/properties/:id/images` | Upload a property image to Cloudinary. Requires `properties.update` or assigned-agent edit rules. |
| `DELETE` | `/api/v1/properties/:id/images/:imageId` | Delete a property image from Cloudinary and the database. |
| `POST` | `/api/v1/properties/:id/documents` | Upload a property document to Cloudinary. Private unless `isPublic=true`. |
| `GET` | `/api/v1/properties/:id/documents` | List property documents for management. |
| `GET` | `/api/v1/properties/:id/documents/:documentId/download` | Get a 5-minute signed URL for a private document, or the direct URL for a public one. |
| `DELETE` | `/api/v1/properties/:id/documents/:documentId` | Delete a property document from Cloudinary and the database. |
| `GET` | `/api/v1/users/me/favorites` | List the caller's favorite published properties. Requires `favorites.manage`. |
| `POST` | `/api/v1/users/me/favorites` | Add a published property to favorites. |
| `DELETE` | `/api/v1/users/me/favorites/:propertyId` | Remove a favorite. Idempotent. |
| `GET` | `/api/v1/users/me/saved-searches` | List the caller's saved searches. Requires `saved_searches.manage`. |
| `POST` | `/api/v1/users/me/saved-searches` | Create a saved search with validated filters. |
| `GET` | `/api/v1/users/me/saved-searches/:id` | Read one saved search. |
| `PATCH` | `/api/v1/users/me/saved-searches/:id` | Update a saved search. |
| `DELETE` | `/api/v1/users/me/saved-searches/:id` | Delete a saved search. |
| `GET` | `/api/v1/users/me/saved-searches/:id/results` | Run a saved search against published properties. |
| `GET` | `/api/v1/locations` | Public active locations with type, parent, featured, search and pagination. |
| `GET` | `/api/v1/locations/featured` | Public featured active locations. |
| `GET` | `/api/v1/locations/tree` | Public active location hierarchy tree. |
| `GET` | `/api/v1/locations/:slug` | Public SEO location page with breadcrumbs, children and published property count. |
| `GET` | `/api/v1/locations/id/:id` | Management location detail, including inactive locations. Requires `taxonomies.manage`. |
| `POST` | `/api/v1/locations` | Create a location. Requires `taxonomies.manage`. |
| `PATCH` | `/api/v1/locations/:id` | Update a location. Requires `taxonomies.manage`. |
| `DELETE` | `/api/v1/locations/:id` | Soft delete a location. Requires `taxonomies.manage`. |
| `GET` | `/api/v1/developers` | Public active developers with search, featured filter and pagination. |
| `GET` | `/api/v1/developers/:slug` | Public developer page with published property count. |
| `GET` | `/api/v1/developers/id/:id` | Management developer detail. Requires `taxonomies.manage`. |
| `POST` | `/api/v1/developers` | Create a developer. Requires `taxonomies.manage`. |
| `PATCH` | `/api/v1/developers/:id` | Update a developer. Requires `taxonomies.manage`. |
| `DELETE` | `/api/v1/developers/:id` | Soft delete a developer. Requires `taxonomies.manage`. |
| `GET` | `/api/v1/search/autocomplete` | Public location and published property suggestions for a search box. |
| `GET` | `/api/v1/search/filters` | Public filter options, active taxonomies and published price/area ranges. |
| `POST` | `/api/v1/enquiries` | Public enquiry form (optional Bearer token). Creates an enquiry and a lead. |
| `GET` | `/api/v1/users/me/enquiries` | List the caller's own enquiries. |
| `POST` | `/api/v1/properties/:id/views` | Record a view of a published property (optional Bearer token). |
| `GET` | `/api/v1/users/me/recently-viewed` | Recently viewed published properties for the caller. |
| `GET` | `/api/v1/users/me/notifications` | The caller's notification inbox. |
| `PATCH` | `/api/v1/users/me/notifications/:id/read` | Mark one notification read. |
| `POST` | `/api/v1/users/me/notifications/read-all` | Mark all unread notifications read. |
| `GET` | `/api/v1/admin/enquiries` | Admin enquiry queue with search, status, source, property and date filters. Requires `leads.read`. |
| `GET` | `/api/v1/admin/enquiries/:id` | Admin enquiry detail with lead and activities. Requires `leads.read`. |
| `POST` | `/api/v1/admin/enquiries/:id/assign` | Assign the enquiry lead to an agent, change priority or unassign. Requires `leads.assign`. |
| `GET` | `/api/v1/admin/leads` | Admin lead list with status, priority, agent, unassigned, property, date and search filters. Requires `leads.read`. |
| `GET` | `/api/v1/admin/leads/:id` | Admin lead detail with contact and activities. Requires `leads.read`. |
| `PATCH` | `/api/v1/admin/leads/:id/status` | Change lead status with transition checks. Requires `leads.update`. |
| `POST` | `/api/v1/admin/leads/:id/activities` | Add a follow-up activity to a lead. Requires `leads.update`. |
| `GET` | `/api/v1/agent/leads` | Leads assigned to the calling agent. Requires `leads.read.assigned`. |
| `GET` | `/api/v1/agent/leads/:id` | Assigned lead detail. Requires `leads.read.assigned`. |
| `POST` | `/api/v1/agent/leads/:id/activities` | Add a follow-up activity to an assigned lead. Requires `leads.update.assigned`. |

Quick checks:

```bash
curl -s http://localhost:4000/api/v1/health
curl -i http://localhost:4000/api/v1/health/ready
curl -s http://localhost:3000/api/v1/health     # through the Vite proxy while pnpm dev runs
```

The API always returns `{ success, data, meta }` or `{ success, error, meta }` (the readiness `503` keeps its `data` so monitors can see which dependency failed). Every response carries `X-Request-Id`.

---

## Verification and tests

Run the focused checks for this sprint:

```bash
pnpm typecheck      # packages + API + web
pnpm test           # API unit/HTTP tests (Vitest + supertest) and web tests (Vitest)
pnpm build          # packages + API tsc build + web client and SSR builds
pnpm db:validate    # Prisma schema validation

pnpm --filter @landsadda/web test        # web tests only (32 tests)
pnpm --filter @landsadda/web build       # client bundle + SSR bundle
pnpm --filter @landsadda/web prerender   # static HTML, robots.txt and sitemap.xml

# Optional: Prisma property repository against a real, migrated MySQL database
MYSQL_TEST_DATABASE_URL=mysql://user:pass@127.0.0.1:3306/landsadda_test \
  pnpm --filter @landsadda/api test:mysql
```

The API test suite covers:

- liveness envelope and metadata,
- request-id acceptance and rejection of unsafe values,
- unversioned health alias,
- readiness `200` when MySQL is up and Redis is skipped,
- readiness `503` when MySQL is down,
- readiness `503` when configured Redis is down,
- `404` failure envelope for unknown routes,
- `400 INVALID_JSON` for malformed JSON,
- default wiring of the health router,
- the health service's `skipped` Redis handling.

The Sprint 2 auth suite (`apps/api/tests/auth.test.ts`) runs the real auth service and HTTP routes against an in-memory repository. It covers register, duplicate email and phone, validation errors, login success, wrong password and unknown email, suspended login, refresh rotation, reuse detection and family revocation, unknown and expired refresh tokens, logout idempotency, Bearer token checks, expired access tokens, suspended-account access checks, profile read and update, agent-field restrictions, password change and session revocation, and role permission enforcement for `GET /roles`. No MySQL instance is needed to run these tests.

The Sprint 3 property suite (`apps/api/tests/properties.test.ts`) covers: create with mirrored category and relations, unique slugs, create validation, coordinate pair rules and invalid or inactive relation ids, forbidden create and anonymous access, field and relation updates, managed read permissions for readers and assigned agents, the full submit/approve/publish/sold workflow, rejection and resubmission, workflow and agent permissions, assignment and unassignment, soft delete rules, invalid transitions, public listing of only published properties, filters, search, sort, pagination metadata, featured and latest lists, and public detail by slug.

The repository suite (`apps/api/tests/properties.repository.test.ts`) calls the real `createPrismaPropertyRepository` with a mocked Prisma client. It checks the queries the repository sends: active property-type lookup, location and developer validation, amenity counts, nested create of amenities and specifications, Decimal-to-number mapping, soft-delete filters, search and range filters, sort mappings, pagination skip/take, relation connect/disconnect updates, nested replacement, error codes and audit-log writes.

The live SQL suite (`apps/api/tests/properties.repository.mysql.test.ts`) is skipped unless `MYSQL_TEST_DATABASE_URL` is set. It runs the same Prisma repository against a migrated database: create with real decimals and join rows, reads, role lookup, updates with category mirror and relation replacement, filtered and sorted lists with pagination, soft delete, audit insert and invalid relation errors. It was run on the build machine against MariaDB 11.4.4 (MySQL-compatible) on port 3307 with the committed migration. Run it against MySQL 8 in CI or locally with the command above.

The media, favorites and saved search HTTP suites (`apps/api/tests/media.test.ts`, `apps/api/tests/favorites.test.ts`, `apps/api/tests/saved-searches.test.ts`) run the real services and routes with in-memory repositories and a fake media storage. They cover media permissions and assigned-agent status rules, primary image rules, deletion and promotion, signed private download URLs versus public document URLs, file signature, type and size checks, storage failure handling, unconfigured media `503`, favorite idempotency, pagination, isolation and status filters, saved search validation, ownership, pagination, the 50-search limit and running saved searches against published properties.

The engagement repository suite (`apps/api/tests/engagement.repository.test.ts`) calls the real Prisma favorites, saved search and media repositories with a mocked Prisma client. The Cloudinary adapter suite (`apps/api/tests/cloudinary.storage.test.ts`) mocks the Cloudinary SDK and checks configuration, image upload options, private versus public document upload options, asset deletion options and signed download URL options.

No live Cloudinary account was available in the build environment. Uploads, downloads and deletes were checked with the fake storage in HTTP tests and with the mocked SDK in the adapter tests. Add real Cloudinary keys to `.env` and run a manual upload check before release.

The Sprint 4 location and developer suites (`apps/api/tests/locations.test.ts`, `apps/api/tests/developers.test.ts`) run the real services and routes against in-memory repositories. They cover public lists, filters, search, pagination, the hierarchy tree, SEO location pages with breadcrumbs and published property counts, management permissions, create/update/move/deactivate/delete rules, hierarchy rank and cycle checks, slug conflicts, soft-delete guards, developer validation and audit logs.

The search suite (`apps/api/tests/search.test.ts`) covers location-subtree matching, property type, developer and amenity slug filters, multi-word search, new sorts, conflicting filter pairs, unknown slugs, autocomplete ranking and validation, filter metadata and published ranges, and the canonical shareable search URL helper.

The taxonomy repository suite (`apps/api/tests/taxonomy.repository.test.ts`) calls the real Prisma location and developer repositories with a mocked Prisma client. It checks list filters, soft-delete guards, ordering, pagination, Decimal mapping, create and update input, soft deletion, property counts, lookup helpers and audit writes. The property repository suite also checks the new slug lookups, location-subtree, developer and amenity filters, all sort mappings and the published range aggregate. The saved search suite checks the new slug-based filters.

No live MySQL 8 server or Docker daemon was available in the build environment for this sprint. The new Prisma repositories were checked with a mocked Prisma client only. Run the optional live MySQL suite and a manual location/developer check against a real database before release.

The Sprint 5 suites (`apps/api/tests/leads.test.ts`, `apps/api/tests/leads.repository.test.ts`) run the real enquiry, lead, view and notification services and routes against in-memory repositories, and call the Prisma repositories with a mocked client. They cover public enquiry creation with linked user, honeypot, duplicate window, rate-limit defaults, invalid or unpublished property, lead creation, notification recipients, audit logs, visitor own enquiries, admin enquiry filters and detail, lead assignment and unassignment, invalid or suspended agents, admin and agent lead lists, ownership scope, allowed and blocked status transitions, status sync to the enquiry, converted and closed timestamps, activity validation and history, property view tracking, recently viewed deduplication and archiving, and notification read, read-all and ownership checks. No live MySQL 8 server was available in the build environment; run the optional live MySQL suite and a manual enquiry/lead check against a real database before release.

The Sprint 2 OTP suite (`apps/api/tests/otp.test.ts`) covers: forgot-password for active, unknown and suspended accounts, hashed codes, `devCode` exposure and hiding, reset success with session revocation, old-password and new-password login, single-use codes, wrong-code counting and lockout, expired codes, invalidation of older codes on resend, email verification including activation of a `PENDING_VERIFICATION` account, phone verification, login by email or SMS OTP, unknown identifiers, validation errors, and reset attempts for unknown emails.

The Sprint 6 web suites (`apps/web/tests/seo.test.ts`, `apps/web/tests/property-search.test.ts`, `apps/web/tests/ssr.test.ts`) run in Node without a browser, MySQL or a live API. They cover formatting, metadata escaping, Open Graph/Twitter output, structured data builders, sitemap XML escaping and deduplication, `robots.txt`, blog and policy content, property search URL parsing and serialisation, and full server renders with a mocked API for the homepage, property list and detail, missing property (`404`), locations, developers, blog, policies, contact, login and the account loader. They also cover API-offline fallbacks and sitemap generation with and without API data.

In the build environment, `pnpm --filter @landsadda/web build`, the Node SSR server smoke check (home, blog, 404, `robots.txt`, `sitemap.xml`, static asset and API proxy `502` when the API is down) and `pnpm --filter @landsadda/web prerender` (20 static pages, `404.html`, `robots.txt`, `sitemap.xml`) ran successfully. A browser pass with real API data, a real enquiry submission, login/register and the account page has not been run in this environment; check those against a running API before release.

### Manual end-to-end check (needs MySQL and Redis)

1. Start MySQL and Redis, apply migrations and seed.
2. Run `pnpm dev`, or build and run the SSR server as shown above.
3. Open [http://localhost:3000](http://localhost:3000). Confirm the homepage loads featured properties and locations from the API (or shows the empty-state message when there are no published properties).
4. Open `/properties`, apply a filter and reload the URL. Confirm the same filtered results return and the page title and canonical link match the filter.
5. Open a property page, send an enquiry and check that the success message appears and the enquiry is stored (admin API or database).
6. Register or sign in, open `/account`, and check favourites, enquiries, recently viewed and notifications. Stop the API and reload a public page; the error state should offer a retry.

If the homepage shows that properties could not be loaded, verify that the API is running on the port in `VITE_API_PROXY_TARGET` (or `API_PROXY_TARGET` for the SSR server).

---

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Homepage says featured properties are not available | Is the API running? Does `curl http://localhost:4000/api/v1/health` work? Does `VITE_API_PROXY_TARGET` (or `API_PROXY_TARGET` for SSR) match the API port? |
| Health readiness says MySQL is down | Is MySQL running and healthy? Does `DATABASE_URL` use the right user, password, host and database? Did `pnpm db:migrate` succeed? |
| Health readiness says Redis is down | Is Redis running at `REDIS_URL`? For local API-only work, set `REDIS_URL=` to skip it. |
| `sitemap.xml` lists only static pages | The API was unreachable when the sitemap was generated. The sitemap falls back to static pages and blog posts. Check the API origin and reload. |
| `prisma migrate dev` cannot connect | Start MySQL first, or run `docker compose up -d mysql`; confirm the host port is not already in use. |
| Seed exits with `NODE_ENV=production` error | The seed is development-only. Use a non-production environment. |
| `EADDRINUSE` on port 3000 or 4000 | Change `WEB_PORT` or `API_PORT` in `.env`; if you change the API port, also update `VITE_API_PROXY_TARGET`. |
| Browser CORS error | The normal local/Docker flows use the same-origin proxy. If calling the API directly from another origin, add it to `CORS_ORIGINS`. |
| `pnpm: command not found` | Run `corepack enable`, or install pnpm 9.15.4 globally. |

Logs are structured JSON from Pino. Set `LOG_LEVEL=debug` for more detail and `LOG_LEVEL=silent` to quiet test runs.

---

## Roadmap

| Sprint | Scope | Main deliverables |
| --- | --- | --- |
| **1 (done)** | Project foundation and configuration | Monorepo, React + Tailwind + Router + Query + Hook Form, Express + TypeScript, MySQL + Prisma schema and migration, Docker, health checks, tests, docs. |
| **2 (done)** | Authentication and user management | Register, login, logout, refresh-token rotation, password hashing, OTP verification, forgot/reset password, roles and permissions, profile endpoints, audit logs. |
| **3 (done)** | Property management backend | Property CRUD, validation, approval workflow, specifications, amenities, archive, publish, sold/rented, assignment, public property APIs, Cloudinary image/document uploads, favorites, saved searches, tests and docs. Property view tracking and enquiry/recently-viewed endpoints move to Sprint 4–5. |
| **4 (done)** | Locations, search and filters | Hierarchical location CRUD and SEO location pages, developer endpoints, advanced property filters with location-hierarchy matching and slug filters, extra sorts, pagination, autocomplete, filter metadata, shareable search URLs, tests and docs. |
| **5 (done)** | Enquiries and lead management | Public enquiry form with honeypot, rate limit and duplicate window; lead creation, assignment, priorities, status transitions and follow-up activities; visitor enquiries, property view tracking, recently viewed and notifications; admin and agent lead APIs; tests and docs. |
| **6 (done)** | Public React frontend | Full homepage, property, location and developer pages, enquiry form, blog, auth and account pages, policies, SSR/prerendering, sitemap, robots, structured data, web tests and docs. |
| **7** | Admin dashboard and WordPress | `/admin/` analytics and all management modules, agent dashboard, headless WordPress at `cms.landsadda.com` feeding `landsadda.com/blog/`, SEO settings. |
| **8** | Testing, optimisation and deployment | End-to-end and integration tests, performance and accessibility passes, production Compose/Nginx, HTTPS, backups, monitoring, launch checklist. |

---

## Security notes for the current sprint

- Secrets are read from environment variables; `.env` is git-ignored and no real credentials are in the repository.
- Helmet sets security headers; `x-powered-by` is disabled.
- CORS uses an explicit allow-list; unknown origins receive `403 CORS_ORIGIN_DENIED`.
- Input bodies are capped at 1 MB and malformed JSON is rejected with `400 INVALID_JSON`.
- API rate limiting is enabled, with a stricter limit on register, login, refresh and logout, and on the public enquiry form.
- Passwords are hashed with bcrypt; response bodies never include hashes, refresh tokens or JWT secrets.
- Access tokens are short-lived HS256 JWTs. Refresh tokens are random, stored only as HMAC-SHA256 hashes and rotated on every use; reuse revokes the whole token family.
- Login uses a dummy hash comparison for unknown emails to keep response times similar.
- Role permissions are reloaded on each request, so suspension and role changes take effect immediately.
- Audit logs record auth and profile events without sensitive values.
- Request ids are sanitised before being echoed to prevent header/log injection.
- Errors do not expose stack traces or database internals in production.
- Logs redact authorization headers, cookies, passwords and tokens.
- The seed script refuses to run in production and requires a 12+ character admin password.
- OTP and password-reset codes are six digits, stored only as HMAC hashes, single use, time limited (`OTP_TTL_SECONDS`) and locked after `OTP_MAX_ATTEMPTS` wrong tries. Resends invalidate older codes. Forgot-password and OTP requests return the same body for known and unknown identifiers. Reset revokes all sessions.
- Media uploads check file size, declared MIME type and file signature (magic bytes). Images are limited to 5 MB and documents to 10 MB. Private documents are uploaded to Cloudinary as authenticated raw assets, never appear in public property responses, and downloads use 5-minute signed URLs. Deleting media removes the Cloudinary asset before the database row.
- Cloudinary credentials stay in environment variables; the API secret is never returned or logged. When the keys are not set, media uploads and private downloads return `503 MEDIA_NOT_CONFIGURED`.
- Favorites and saved searches are always scoped to the authenticated user; another user's saved search id returns `404`. Saved search filters reject unknown keys.
- Location and developer management requires `taxonomies.manage`. Hierarchy rank, cycle, child and in-use checks protect location integrity. Slugs are validated. Public location, developer, search and property endpoints only expose active, non-deleted records (and only published properties). Unknown slug filters return an empty list, not an error.
- Audit logs record media, favorite, saved search, location, developer, enquiry and lead events without file contents or secrets.
- The public enquiry form uses a `website` honeypot, a per-IP rate limit and a duplicate window. IP addresses are stored only as SHA-256 hashes for enquiries and property views. Lead lists, lead detail, assignment, status changes and activities are protected by `leads.*` permissions; agents only reach leads assigned to themselves. Notifications are scoped to the signed-in user. Property views only record published, non-deleted properties.
- Not yet implemented (later sprints): a real email or SMS delivery provider, CSRF protection for cookie-based sessions (web access and refresh tokens are stored in browser `localStorage` for now), HTTPS termination, backup automation, and automated checks against live Cloudinary and MySQL 8 (the build environment used a mocked Cloudinary SDK and MariaDB 11.4).
- Public pages server-render meta tags and JSON-LD from escaped values. Auth and account pages use `noindex`; 404 pages return HTTP `404` with `noindex,follow` and no canonical link. Enquiry and auth forms validate on the client with the same Zod schemas as the API; the API remains the source of truth.

---

## License

Private and proprietary. © LANDSADDA.
