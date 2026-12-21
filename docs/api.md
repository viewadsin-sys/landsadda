# LANDSADDA API — v1

**Status:** Sprint 1 foundation. Only the endpoints listed under **Implemented** are live. The endpoints under **Planned** describe the agreed contract and are not available yet.

| Environment | Base URL |
| --- | --- |
| Local API directly | `http://localhost:4000/api/v1` |
| Local web app (proxied) | `http://localhost:3000/api/v1` |
| Production (target) | `https://api.landsadda.com/api/v1` |

## Conventions

- All bodies are JSON (UTF-8).
- Every response has a request id. Send a safe `X-Request-Id` (letters, numbers, `.`, `_`, `-`; max 64 characters) to trace a call, or let the API generate one. The value is echoed in the `X-Request-Id` response header and in `meta.requestId`.
- Errors never include stack traces. In production, unexpected errors return a generic message.
- The browser calls the API through the same origin (`/api/v1`) so cookies and future CSRF tokens stay first-party.
- Rate limit: `RATE_LIMIT_MAX` requests per `RATE_LIMIT_WINDOW_MS` (default 300 per 15 minutes) per IP. Health endpoints are excluded. Exceeding the limit returns `429 RATE_LIMITED`.

### Success envelope

```json
{
  "success": true,
  "data": {},
  "meta": {
    "requestId": "6f1c2c53-8a80-4a6e-9d9d-1a6436f5f0aa",
    "timestamp": "2026-12-21T17:00:00.000Z"
  }
}
```

Paginated endpoints will add `meta.pagination`:

```json
{
  "page": 1,
  "limit": 12,
  "total": 48,
  "totalPages": 4,
  "hasNextPage": true,
  "hasPreviousPage": false
}
```

### Failure envelope

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Some fields are invalid.",
    "details": [{ "path": "email", "message": "Enter a valid email address" }]
  },
  "meta": {
    "requestId": "6f1c2c53-8a80-4a6e-9d9d-1a6436f5f0aa",
    "timestamp": "2026-12-21T17:00:00.000Z"
  }
}
```

`details` is omitted when there is nothing to add. Do not parse `message`; branch on `code`.

| HTTP | `error.code` | Meaning |
| --- | --- | --- |
| 400 | `BAD_REQUEST` | Request is malformed. |
| 400 | `INVALID_JSON` | Body is not valid JSON. |
| 401 | `UNAUTHORIZED` | Authentication is missing or invalid (from Sprint 2). |
| 403 | `FORBIDDEN` / `CORS_ORIGIN_DENIED` | Role or origin is not allowed. |
| 404 | `NOT_FOUND` / `ROUTE_NOT_FOUND` | Resource or route does not exist. |
| 409 | `CONFLICT` / `DUPLICATE_RECORD` / `RELATION_CONFLICT` | Unique or foreign-key conflict. |
| 422 | `VALIDATION_ERROR` | Zod validation failed; see `details`. |
| 429 | `RATE_LIMITED` | Too many requests. |
| 500 | `INTERNAL_SERVER_ERROR` | Unexpected server error. |
| 503 | — | Used only by the readiness endpoint, which keeps its `data` body. |

## Implemented endpoints

### `GET /api/v1/health` (liveness)

Also available at `GET /health` for load balancers and container probes. This check never calls MySQL or Redis.

```json
{
  "success": true,
  "data": {
    "status": "ok",
    "service": "landsadda-api",
    "version": "0.1.0",
    "environment": "development",
    "timestamp": "2026-12-21T17:00:00.000Z",
    "uptimeSeconds": 42
  },
  "meta": {
    "requestId": "…",
    "timestamp": "2026-12-21T17:00:00.000Z"
  }
}
```

Always returns `200` while the process can serve requests.

### `GET /api/v1/health/ready` (readiness)

Also available at `GET /health/ready`.

| Dependency | Required? | `status` values |
| --- | --- | --- |
| MySQL | Yes | `up`, `down` |
| Redis | Only when `REDIS_URL` is set | `up`, `down`, `skipped` |

`latencyMs` is rounded to two decimals. It is `null` for `skipped`.

The response is `200` only when MySQL is `up` and Redis is not `down`.

```json
{
  "success": true,
  "data": {
    "status": "ok",
    "version": "0.1.0",
    "timestamp": "2026-12-21T17:00:00.000Z",
    "uptimeSeconds": 42,
    "checks": {
      "database": { "status": "up", "latencyMs": 1.84 },
      "redis": { "status": "up", "latencyMs": 0.62 }
    }
  },
  "meta": {
    "requestId": "…",
    "timestamp": "2026-12-21T17:00:00.000Z"
  }
}
```

When a check fails, HTTP status is `503`, `success` is `false`, `data.status` is `not_ready`, and the failing dependency has `status: "down"`.

### `GET /` (service information, unversioned)

Small discovery document that points to the health endpoints:

```json
{
  "success": true,
  "data": {
    "name": "landsadda-api",
    "version": "0.1.0",
    "health": "/api/v1/health",
    "readiness": "/api/v1/health/ready"
  },
  "meta": { "requestId": "…", "timestamp": "…" }
}
```

## Planned endpoints

These are part of the product contract and will be implemented in the listed sprint. They are **not** available in Sprint 1.

| Area | Endpoints | Sprint |
| --- | --- | --- |
| Authentication | `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `POST /auth/refresh`, `GET /auth/me`, `POST /auth/forgot-password`, `POST /auth/reset-password` | 2 |
| Users | `GET/PATCH /users/me`, `PUT /users/me/password`, `GET/POST/DELETE /users/me/favorites`, `GET /users/me/enquiries`, `GET /users/me/saved-searches`, `GET /users/me/recently-viewed` | 2–3 |
| Properties (public) | `GET /properties`, `GET /properties/featured`, `GET /properties/latest`, `GET /properties/:slug` | 3–4 |
| Properties (management) | `POST /properties`, `PATCH /properties/:id`, `DELETE /properties/:id`, `POST /properties/:id/images`, `POST /properties/:id/submit`, `POST /properties/:id/publish`, `POST /properties/:id/approve`, `POST /properties/:id/reject`, `POST /properties/:id/status`, `POST /properties/:id/assign` | 3 |
| Locations | `GET /locations`, `GET /locations/:slug`, admin CRUD under `/admin/locations` | 4 |
| Developers | `GET /developers`, `GET /developers/:slug`, admin CRUD under `/admin/developers` | 4 |
| Enquiries and leads | `POST /enquiries`, `GET /admin/enquiries`, `GET /admin/enquiries/:id`, `POST /admin/enquiries/:id/assign`, `GET /admin/leads`, `PATCH /admin/leads/:id/status`, `POST /admin/leads/:id/activities`, `GET /agent/leads` | 5 |
| Admin | `GET /admin/dashboard`, CRUD for users, agents, properties, locations, developers, amenities, media, banners, SEO and settings, `GET /admin/reports`, `GET /admin/audit-logs`, role and permission management | 7 |
| Agent | `GET /agent/properties`, `PATCH /agent/properties/:id`, `GET /agent/leads`, `POST /agent/leads/:id/activities`, `GET/PATCH /agent/profile` | 7 |
| SEO | `GET /sitemap.xml`, `GET /robots.txt` (served by the web/SSR layer with data from the API) | 6 |
| Blog | Not part of this API. The React blog reads the headless WordPress REST API at `cms.landsadda.com` through a server-side adapter. | 7 |

## Versioning

- The API prefix is `/api/v1` and comes from `API_PREFIX`.
- Breaking changes go to `/api/v2`; additive fields stay in v1.
- `/health` and `/health/ready` are stable operational aliases. `/` is an unversioned discovery document.

## Related code

- App wiring: `apps/api/src/app.ts`
- Health module: `apps/api/src/modules/health/`
- Error handling: `apps/api/src/middleware/error-handler.ts`
- Shared contracts: `packages/shared-types/src/index.ts`
- Tests: `apps/api/tests/health.test.ts`
