# LANDSADDA API — v1

**Status:** Sprint 1 foundation + Sprint 2 authentication, roles, permissions and profile. The endpoints under **Implemented** are live. The endpoints under **Planned** describe the agreed contract and are not available yet.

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
- Rate limit: `RATE_LIMIT_MAX` requests per `RATE_LIMIT_WINDOW_MS` (default 300 per 15 minutes) per IP. Health endpoints are excluded. Credential endpoints (`/auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout`) use a stricter limit: `AUTH_RATE_LIMIT_MAX` per `AUTH_RATE_LIMIT_WINDOW_MS` (default 20 per 15 minutes). Exceeding a limit returns `429 RATE_LIMITED`.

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
| 401 | `UNAUTHORIZED` | Authentication is missing or invalid. |
| 401 | `INVALID_TOKEN` / `TOKEN_EXPIRED` | Access token is invalid or expired. |
| 401 | `INVALID_CREDENTIALS` | Email or password is wrong on login. |
| 401 | `INVALID_REFRESH_TOKEN` / `REFRESH_TOKEN_EXPIRED` | Refresh token is unknown, revoked (unused) or expired. |
| 401 | `REFRESH_TOKEN_REUSED` | An already-used refresh token was sent. The whole token family is revoked. |
| 401 | `INVALID_CURRENT_PASSWORD` | Current password is wrong on password change. |
| 403 | `FORBIDDEN` / `CORS_ORIGIN_DENIED` | Role or origin is not allowed. |
| 403 | `ACCOUNT_INACTIVE` | Account status is not `ACTIVE`. |
| 403 | `AGENT_PROFILE_FORBIDDEN` | A non-agent user tried to change agent profile fields. |
| 404 | `NOT_FOUND` / `ROUTE_NOT_FOUND` / `USER_NOT_FOUND` | Resource, route or user does not exist. |
| 409 | `CONFLICT` / `DUPLICATE_RECORD` / `RELATION_CONFLICT` | Unique or foreign-key conflict. |
| 409 | `EMAIL_IN_USE` / `PHONE_IN_USE` | Email or phone is already registered. |
| 422 | `VALIDATION_ERROR` | Zod validation failed; see `details`. |
| 429 | `RATE_LIMITED` | Too many requests. |
| 500 | `INTERNAL_SERVER_ERROR` / `ROLE_NOT_CONFIGURED` | Unexpected server error or missing seed data. |
| 503 | — | Used only by the readiness endpoint, which keeps its `data` body. |

## Implemented endpoints

### Health

#### `GET /api/v1/health` (liveness)

Also available at `GET /health` for load balancers and container probes. This check never calls MySQL or Redis. Always returns `200` while the process can serve requests.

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
  "meta": { "requestId": "…", "timestamp": "…" }
}
```

#### `GET /api/v1/health/ready` (readiness)

Also available at `GET /health/ready`.

| Dependency | Required? | `status` values |
| --- | --- | --- |
| MySQL | Yes | `up`, `down` |
| Redis | Only when `REDIS_URL` is set | `up`, `down`, `skipped` |

`latencyMs` is rounded to two decimals and is `null` for `skipped`. The response is `200` only when MySQL is `up` and Redis is not `down`. When a check fails, HTTP status is `503`, `success` is `false`, `data.status` is `not_ready`, and the failing dependency has `status: "down"`.

#### `GET /` (service information, unversioned)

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

### Authentication

Sessions use a short-lived **JWT access token** (default 15 minutes, `HS256`) and an **opaque refresh token** (default 30 days). Send the access token as `Authorization: Bearer <accessToken>`.

Refresh tokens are stored only as an HMAC-SHA256 hash. Every login starts a token family. `POST /auth/refresh` rotates the token: the old token is revoked and replaced in the same family. If an already-revoked or already-rotated token is sent again, the API treats it as token reuse, revokes the whole family and returns `401 REFRESH_TOKEN_REUSED`.

Login compares against a dummy hash when the email is unknown, so response time does not reveal whether an account exists. Secrets (`passwordHash`, refresh token, JWT secret) are never returned.

#### `POST /api/v1/auth/register`

Body:

```json
{
  "name": "Asha Rao",
  "email": "asha@example.com",
  "phone": "9876543210",
  "password": "Str0ngPassw0rd!"
}
```

| Field | Rules |
| --- | --- |
| `name` | Required, 2–120 characters. |
| `email` | Required, valid email, normalised to lowercase. |
| `phone` | Optional Indian mobile number (+91 / 0 prefix allowed). Stored as `+91XXXXXXXXXX`. |
| `password` | Required, 8–72 characters, at least one letter and one number. Hashed with bcrypt (`BCRYPT_ROUNDS`, default 12). |

The account gets status `ACTIVE`, the seeded `user` role and its permissions. Returns `201`:

```json
{
  "success": true,
  "data": {
    "user": {
      "id": "uuid",
      "name": "Asha Rao",
      "email": "asha@example.com",
      "phone": "+919876543210",
      "status": "ACTIVE",
      "emailVerifiedAt": null,
      "phoneVerifiedAt": null,
      "avatarUrl": null,
      "bio": null,
      "agencyName": null,
      "agentTitle": null,
      "agentLicenseNumber": null,
      "agentSpecialties": null,
      "lastLoginAt": null,
      "createdAt": "2026-12-23T10:00:00.000Z",
      "updatedAt": "2026-12-23T10:00:00.000Z",
      "roles": [{ "slug": "user", "name": "User" }],
      "permissions": ["profile.read", "profile.update", "favorites.manage", "saved_searches.manage", "enquiries.create"]
    },
    "tokens": {
      "accessToken": "eyJhbGciOi…",
      "refreshToken": "opaque-random-token",
      "tokenType": "Bearer",
      "accessTokenExpiresIn": 900,
      "refreshTokenExpiresAt": "2027-01-22T10:00:00.000Z"
    }
  },
  "meta": { "requestId": "…", "timestamp": "…" }
}
```

Errors: `409 EMAIL_IN_USE`, `409 PHONE_IN_USE`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`.

#### `POST /api/v1/auth/login`

Body: `{ "email": "asha@example.com", "password": "Str0ngPassw0rd!" }`

Returns `200` with the same `{ user, tokens }` shape as register. Updates `lastLoginAt`. Errors: `401 INVALID_CREDENTIALS` (same message for unknown email and wrong password), `403 ACCOUNT_INACTIVE`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`.

#### `POST /api/v1/auth/refresh`

Body: `{ "refreshToken": "<current refresh token>" }`

Returns `200` with a fresh access token and a **new** refresh token. The old refresh token stops working immediately. Errors: `401 INVALID_REFRESH_TOKEN`, `401 REFRESH_TOKEN_EXPIRED`, `401 REFRESH_TOKEN_REUSED`, `403 ACCOUNT_INACTIVE`, `422 VALIDATION_ERROR`.

#### `POST /api/v1/auth/logout`

Body: `{ "refreshToken": "<current refresh token>" }` (optional).

Revokes the token family that contains the supplied token. Returns `200`:

```json
{ "success": true, "data": { "loggedOut": true }, "meta": { "requestId": "…", "timestamp": "…" } }
```

Logout is idempotent. An unknown, revoked or missing token still returns `200`.

#### `GET /api/v1/auth/me`

Requires `Authorization: Bearer <accessToken>`. Returns the safe user object (same shape as `data.user` above) with current roles and permissions from the database. Errors: `401 UNAUTHORIZED`, `401 INVALID_TOKEN`, `401 TOKEN_EXPIRED`.

### Users (profile)

#### `GET /api/v1/users/me`

Requires authentication and the `profile.read` permission. Returns the safe user object.

#### `PATCH /api/v1/users/me`

Requires authentication and the `profile.update` permission. Provide at least one field. All fields are optional. Use `null` or an empty string to clear a nullable field.

| Field | Rules |
| --- | --- |
| `name` | 2–120 characters. |
| `phone` | Indian mobile number or `null`. |
| `avatarUrl` | Valid URL (max 1000) or `null`. |
| `bio` | Max 2000 characters or `null`. |
| `agencyName` | Max 160 characters or `null`. Agent, manager, admin and super admin only. |
| `agentTitle` | Max 120 characters or `null`. Agent roles only. |
| `agentLicenseNumber` | Max 80 characters or `null`. Agent roles only. |
| `agentSpecialties` | Array of up to 20 strings (60 characters each) or `null`. Agent roles only. |

Returns `200` with the updated safe user object. Errors: `401 UNAUTHORIZED`, `403 AGENT_PROFILE_FORBIDDEN`, `409 PHONE_IN_USE`, `422 VALIDATION_ERROR`.

#### `PUT /api/v1/users/me/password`

Requires authentication and the `profile.update` permission.

Body:

```json
{ "currentPassword": "Str0ngPassw0rd!", "newPassword": "N3wStrongPassword" }
```

`newPassword` follows the password rules and must differ from `currentPassword`. On success, the password hash is replaced and **all refresh tokens for the user are revoked**. Return:

```json
{ "success": true, "data": { "passwordChanged": true }, "meta": { "requestId": "…", "timestamp": "…" } }
```

Errors: `401 INVALID_CURRENT_PASSWORD`, `422 VALIDATION_ERROR`.

### Roles and permissions

Roles are seeded in the database (`super-admin`, `admin`, `manager`, `agent`, `user`) and hold a JSON array of permission strings in `roles.permissions`. `*` grants every permission and is reserved for `super-admin`.

- The authenticate middleware verifies the access token, then reloads the user and roles. Role changes and account suspension apply to existing access tokens on the next request.
- `requirePermission('permission.name')` protects a route. A missing permission returns `403 FORBIDDEN`.
- The `profile.read` and `profile.update` permissions protect the profile routes.
- `GET /api/v1/auth/me` and the profile endpoints return the effective, deduplicated `permissions` array.

#### `GET /api/v1/roles`

Requires authentication and `roles.manage` (Super Admin). Returns `200` with an array of roles:

```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "name": "Super Admin",
      "slug": "super-admin",
      "description": "Full platform access, including roles and permissions.",
      "permissions": ["*"],
      "isSystem": true
    }
  ],
  "meta": { "requestId": "…", "timestamp": "…" }
}
```

Errors: `401 UNAUTHORIZED`, `403 FORBIDDEN`.

### Audit log

The API writes audit records to `audit_logs` for: `auth.register`, `auth.login`, `auth.logout`, `auth.refresh_token_reused`, `user.profile_updated`, `user.password_changed`. Entries store the user id, action, entity, IP address, user agent, request id and non-sensitive new values. A failed audit write is logged but does not fail the request.

## Planned endpoints

These are part of the product contract and will be implemented in the listed sprint. They are **not** available yet.

| Area | Endpoints | Sprint |
| --- | --- | --- |
| Password recovery and OTP | `POST /auth/forgot-password`, `POST /auth/reset-password`, `POST /auth/otp/request`, `POST /auth/otp/verify` | Next auth increment |
| Users | `GET/POST/DELETE /users/me/favorites`, `GET /users/me/enquiries`, `GET /users/me/saved-searches`, `GET /users/me/recently-viewed` | 3 |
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
- Identity modules: `apps/api/src/modules/auth/`, `apps/api/src/modules/users/`, `apps/api/src/modules/roles/`
- Auth middleware: `apps/api/src/middleware/authenticate.ts`
- Error handling: `apps/api/src/middleware/error-handler.ts`
- Shared contracts: `packages/shared-types/src/index.ts`
- Shared validation: `packages/validation/src/index.ts`
- Tests: `apps/api/tests/health.test.ts`, `apps/api/tests/auth.test.ts`
