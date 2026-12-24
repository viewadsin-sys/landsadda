# LANDSADDA API — v1

**Status:** Sprint 1 foundation + Sprint 2 authentication, roles, permissions, profile, OTP verification and password recovery + Sprint 3 property management (CRUD, approval workflow, public read API, Cloudinary image and document uploads, favorites and saved searches) + Sprint 4 locations, developers, advanced search, autocomplete and shareable search URLs + Sprint 5 enquiries, lead management, property view tracking and notifications. The endpoints under **Implemented** are live. The endpoints under **Planned** describe the agreed contract and are not available yet.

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
- Rate limit: `RATE_LIMIT_MAX` requests per `RATE_LIMIT_WINDOW_MS` (default 300 per 15 minutes) per IP. Health endpoints are excluded. Credential endpoints (`/auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout`) use a stricter limit: `AUTH_RATE_LIMIT_MAX` per `AUTH_RATE_LIMIT_WINDOW_MS` (default 20 per 15 minutes). The public enquiry form uses `ENQUIRY_RATE_LIMIT_MAX` per `ENQUIRY_RATE_LIMIT_WINDOW_MS` (default 10 per 10 minutes). Exceeding a limit returns `429 RATE_LIMITED`.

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
| 400 | `INVALID_OTP` | OTP or reset code is wrong, already used, or no code exists. |
| 400 | `OTP_EXPIRED` | OTP or reset code has expired. |
| 429 | `OTP_ATTEMPTS_EXCEEDED` | Too many wrong codes. Request a new code. |
| 400 | `INVALID_PROPERTY_TYPE` / `INVALID_LOCATION` / `INVALID_DEVELOPER` / `INVALID_AMENITY` / `INVALID_AGENT` | A property reference or agent is invalid. |
| 400 | `INVALID_LOCATION_PARENT` | The parent location or location type breaks the location hierarchy. |
| 400 | `FILE_REQUIRED` / `INVALID_FILE` / `INVALID_UPLOAD` | Upload has no file, the file is empty, or it uses the wrong field. |
| 404 | `PROPERTY_NOT_FOUND` | Property does not exist or is not available. |
| 404 | `LOCATION_NOT_FOUND` / `DEVELOPER_NOT_FOUND` | Location or developer does not exist, is inactive, or is deleted. |
| 404 | `IMAGE_NOT_FOUND` / `DOCUMENT_NOT_FOUND` / `SAVED_SEARCH_NOT_FOUND` | Media item or saved search does not exist or is not available to the caller. |
| 409 | `SAVED_SEARCH_LIMIT_REACHED` | The user already has 50 saved searches. |
| 413 | `FILE_TOO_LARGE` | Image is over 5 MB or document is over 10 MB. |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | File type is not allowed, or the file contents do not match the declared type. |
| 502 | `MEDIA_STORAGE_ERROR` | Cloudinary rejected a request or could not be reached. |
| 503 | `MEDIA_NOT_CONFIGURED` | Cloudinary keys are not set on the server. |
| 400 | `SPAM_DETECTED` | The public enquiry form honeypot field was filled. |
| 409 | `DUPLICATE_ENQUIRY` | The same contact sent an enquiry for the same property inside `ENQUIRY_DUPLICATE_WINDOW_MINUTES` (default 10). |
| 409 | `INVALID_STATUS_TRANSITION` | The property workflow step or lead status change is not allowed from the current status. |
| 404 | `ENQUIRY_NOT_FOUND` / `LEAD_NOT_FOUND` / `NOTIFICATION_NOT_FOUND` | Enquiry, lead or notification does not exist or is not available to the caller. |
| 409 | `SLUG_CONFLICT` | A unique slug for a property, location or developer could not be generated, or an explicit slug is already in use. |
| 409 | `LOCATION_HAS_CHILDREN` | The location still has child locations. |
| 409 | `LOCATION_IN_USE` / `DEVELOPER_IN_USE` | Properties still reference the location or developer. |
| 403 | `FORBIDDEN` / `CORS_ORIGIN_DENIED` | Role or origin is not allowed. |
| 403 | `ACCOUNT_INACTIVE` | Account status is not `ACTIVE`. |
| 403 | `AGENT_PROFILE_FORBIDDEN` | A non-agent user tried to change agent profile fields. |
| 404 | `NOT_FOUND` / `ROUTE_NOT_FOUND` / `USER_NOT_FOUND` | Resource, route or user does not exist. |
| 409 | `CONFLICT` / `DUPLICATE_RECORD` / `RELATION_CONFLICT` | Unique or foreign-key conflict. |
| 409 | `EMAIL_IN_USE` / `PHONE_IN_USE` | Email or phone is already registered. |
| 422 | `VALIDATION_ERROR` | Zod validation failed; see `details`. |
| 429 | `RATE_LIMITED` | Too many requests. |
| 500 | `INTERNAL_SERVER_ERROR` / `ROLE_NOT_CONFIGURED` | Unexpected server error or missing seed data. |
| 503 | — | Used by the readiness endpoint, which keeps its `data` body. |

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

### Password recovery and OTP

No email or SMS provider is connected in Sprint 2. The service hands each code to a delivery adapter, and the default adapter logs it. Outside production, the API also returns the code as `devCode` so local testing works end to end. In production `devCode` is never returned and the code is not logged.

Code rules:

- Six random digits, valid for `OTP_TTL_SECONDS` (default 600 seconds, 10 minutes).
- Stored only as an HMAC-SHA256 hash keyed with `JWT_REFRESH_SECRET`. The identifier, purpose and code are bound into the hash.
- Requesting a new code invalidates every earlier unconsumed code for the same identifier, channel and purpose.
- A code is single use. Five wrong tries (the `OTP_MAX_ATTEMPTS` value) lock it with `429 OTP_ATTEMPTS_EXCEEDED`. Request a new code to retry.
- Email identifiers are normalised to lowercase. Phone identifiers are normalised to `+91XXXXXXXXXX`.
- `POST /auth/forgot-password` and `POST /auth/otp/request` always return the same `200` body for known and unknown identifiers. This stops account enumeration.

#### `POST /api/v1/auth/forgot-password`

Body: `{ "email": "asha@example.com" }`

For an active account, creates a `PASSWORD_RESET` code and sends it to the account email address. For an unknown, deleted or inactive account, it creates nothing and returns the same body.

```json
{
  "success": true,
  "data": { "requested": true, "expiresInSeconds": 600, "devCode": "123456" },
  "meta": { "requestId": "…", "timestamp": "…" }
}
```

`devCode` appears only in non-production when `exposeDevCodes` is on (the default for `pnpm dev`). Errors: `422 VALIDATION_ERROR`, `429 RATE_LIMITED`.

#### `POST /api/v1/auth/reset-password`

Body:

```json
{ "email": "asha@example.com", "code": "123456", "newPassword": "N3wStrongPassword" }
```

Checks the newest `PASSWORD_RESET` code, consumes it, replaces the password hash and revokes **all** refresh tokens for the user. `newPassword` follows the password rules.

```json
{ "success": true, "data": { "passwordReset": true }, "meta": { "requestId": "…", "timestamp": "…" } }
```

Errors: `400 INVALID_OTP`, `400 OTP_EXPIRED`, `429 OTP_ATTEMPTS_EXCEEDED`, `403 ACCOUNT_INACTIVE`, `422 VALIDATION_ERROR`. The code is checked before account status. An unknown email or an inactive account with an arbitrary code both return `400 INVALID_OTP`, so the endpoint does not reveal account state.

#### `POST /api/v1/auth/otp/request`

Body: `{ "identifier": "asha@example.com", "channel": "EMAIL", "purpose": "EMAIL_VERIFICATION" }`

| `purpose` | Allowed `channel` | Identifier | Effect after verification |
| --- | --- | --- | --- |
| `EMAIL_VERIFICATION` | `EMAIL` | Account email | Sets `emailVerifiedAt`; activates a `PENDING_VERIFICATION` account. |
| `PHONE_VERIFICATION` | `SMS` | Account phone | Sets `phoneVerifiedAt`. |
| `LOGIN` | `EMAIL` or `SMS` | Account email or phone | Returns a full session (tokens) like login. |

Codes are issued only for accounts that exist, are not deleted, and are `ACTIVE` (or `PENDING_VERIFICATION` for verification purposes). Otherwise the response is the same generic `200` body without `devCode`.

Response: `{ "requested": true, "expiresInSeconds": 600, "devCode": "123456" }` (same rules for `devCode` as forgot-password).

Errors: `422 VALIDATION_ERROR` (wrong channel for the purpose, bad email or mobile format), `429 RATE_LIMITED`.

#### `POST /api/v1/auth/otp/verify`

Body:

```json
{
  "identifier": "asha@example.com",
  "channel": "EMAIL",
  "purpose": "LOGIN",
  "code": "123456"
}
```

For verification purposes the response carries the updated user. For `LOGIN` it also carries `tokens`, so the client is signed in:

```json
{
  "success": true,
  "data": {
    "verified": true,
    "purpose": "LOGIN",
    "user": { "id": "uuid", "email": "asha@example.com", "lastLoginAt": "2026-12-23T10:00:00.000Z" },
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

Errors: `400 INVALID_OTP`, `400 OTP_EXPIRED`, `429 OTP_ATTEMPTS_EXCEEDED`, `403 ACCOUNT_INACTIVE`, `422 VALIDATION_ERROR`.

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

The API writes audit records to `audit_logs` for: `auth.register`, `auth.login`, `auth.login_otp`, `auth.logout`, `auth.refresh_token_reused`, `auth.otp_requested`, `auth.email_verified`, `auth.phone_verified`, `auth.password_reset_requested`, `auth.password_reset`, `user.profile_updated`, `user.password_changed`, `property.created`, `property.updated`, `property.deleted`, `property.submitted`, `property.approved`, `property.rejected`, `property.published`, `property.status_changed`, `property.assigned`, `property.image_uploaded`, `property.image_deleted`, `property.document_uploaded`, `property.document_deleted`, `favorite.added`, `favorite.removed`, `saved_search.created`, `saved_search.updated`, `saved_search.deleted`. Entries store the user id, action, entity, IP address, user agent, request id and non-sensitive new values. Codes and passwords are never written to the audit log. A failed audit write is logged but does not fail the request. Sprint 4 adds `location.created`, `location.updated`, `location.deleted`, `developer.created`, `developer.updated` and `developer.deleted`.

### Properties

Money values (`price`, `pricePerSqYard`) and `area` are returned as JSON numbers. Inputs accept numbers and numeric strings.

#### Public endpoints (published properties only)

| Method | Path | Notes |
| --- | --- | --- |
| `GET` | `/api/v1/properties` | List published properties. `data` is an array; pagination is in `meta.pagination`. |
| `GET` | `/api/v1/properties/featured` | Published and featured. `limit` default 6, max 24. |
| `GET` | `/api/v1/properties/latest` | Newest published. `limit` default 6, max 24. |
| `GET` | `/api/v1/properties/:slug` | Full detail of a published property. Other statuses return `404 PROPERTY_NOT_FOUND`. |

`GET /properties` filters:

- `q`: every word must match the title, address, description, location name, developer name or property type name. Words are separated by spaces.
- `category`, `listingType`, `facing`, `approvalType`, `featured=true|false`.
- `propertyTypeId` (UUID) or `type` (property type slug, for example `open-plots`). Do not send both.
- `locationId` (UUID, exact location) or `location` (location slug). `location` also matches active child locations, so `location=hyderabad` includes plots in Shadnagar and Kadthal. Do not send both.
- `developer` (developer slug).
- `amenities`: comma-separated amenity slugs (`amenities=gated-community,water-supply`). A property must have all listed amenities. At most 10 slugs.
- `minPrice`, `maxPrice`, `minArea`, `maxArea`.
- `sort`: `newest` (default), `oldest`, `price_asc`, `price_desc`, `area_asc`, `area_desc`, `price_per_sq_yard_asc`, `price_per_sq_yard_desc`.
- `page` (default 1) and `limit` (default 12, max 48).

`maxPrice` must be at least `minPrice`, and `maxArea` at least `minArea`. Sending both `propertyTypeId` and `type`, or both `locationId` and `location`, returns `422 VALIDATION_ERROR`. A well-formed slug that does not match an active record (unknown location, type, developer or amenity) returns `200` with an empty list, so shared URLs stay stable after a record is retired. Invalid slugs, too many amenities and unknown sort values return `422`.

A summary item contains: `id`, `title`, `slug`, `category`, `listingType`, `status`, `price`, `pricePerSqYard`, `area`, `areaUnit`, `address`, `propertyType`, `location`, `developer`, `isFeatured`, `primaryImage`, `publishedAt`, `createdAt`, `updatedAt`. Detail adds `description`, `propertyTypeId`, `locationId`, `developerId`, `latitude`, `longitude`, `facing`, `approvalType`, `reraNumber`, `videoUrl`, `seoTitle`, `seoDescription`, `rejectionReason`, workflow timestamps, `createdBy`, `assignedAgent`, `images`, `amenities` and `specifications`.

#### Management endpoints

All require `Authorization: Bearer <accessToken>`.

| Method | Path | Permission | Notes |
| --- | --- | --- | --- |
| `GET` | `/api/v1/properties/id/:id` | `properties.read` or `properties.read.assigned` (assigned agent only) | Read any status, including drafts. |
| `POST` | `/api/v1/properties` | `properties.create` | Creates in `DRAFT`. Slug comes from the title; conflicts get `-2`, `-3` and so on. Returns `201`. |
| `PATCH` | `/api/v1/properties/:id` | `properties.update`, or `properties.update.assigned` when assigned | Agents can edit only `DRAFT`, `PENDING_APPROVAL` or `REJECTED` and cannot set `isFeatured`. |
| `DELETE` | `/api/v1/properties/:id` | `properties.delete` | Soft delete. Allowed only in `DRAFT`, `REJECTED` or `ARCHIVED`. Returns `{ "deleted": true }`. |
| `POST` | `/api/v1/properties/:id/submit` | `properties.submit`, or `properties.update.assigned` when assigned | `DRAFT`/`REJECTED` → `PENDING_APPROVAL`. Clears a previous rejection. |
| `POST` | `/api/v1/properties/:id/approve` | `properties.approve` | `PENDING_APPROVAL` → `APPROVED`. |
| `POST` | `/api/v1/properties/:id/reject` | `properties.approve` | Body `{ "reason": "..." }` (3–500 characters). `PENDING_APPROVAL` → `REJECTED`. |
| `POST` | `/api/v1/properties/:id/publish` | `properties.publish` | `APPROVED` → `PUBLISHED`. |
| `POST` | `/api/v1/properties/:id/status` | `properties.update` | Body `{ "status": "SOLD" | "RENTED" | "ARCHIVED" }`. `SOLD`/`RENTED` only from `PUBLISHED`. `ARCHIVED` from `APPROVED`, `PUBLISHED`, `SOLD` or `RENTED`. |
| `POST` | `/api/v1/properties/:id/assign` | `properties.update` | Body `{ "agentId": "uuid" }` or `{ "agentId": null }` to unassign. The user must be an active account with the `agent` role. |

Create body:

```json
{
  "title": "Gated Villa Plot in Shadnagar",
  "description": "A 300 square yard DTCP approved villa plot in a gated layout with clear title.",
  "propertyTypeId": "uuid",
  "listingType": "SALE",
  "price": 4500000,
  "pricePerSqYard": 15000,
  "area": 300,
  "areaUnit": "SQ_YARD",
  "locationId": "uuid",
  "address": "Survey 45, Kadthal Road, Shadnagar, Telangana",
  "latitude": 17.048,
  "longitude": 78.314,
  "facing": "EAST",
  "approvalType": "DTCP",
  "reraNumber": "P02400001234",
  "developerId": "uuid",
  "amenityIds": ["uuid"],
  "specifications": [{ "name": "Plot dimensions", "value": "30 x 50 ft" }]
}
```

Required: `title`, `description`, `propertyTypeId`, `listingType`, `price`, `area`, `areaUnit`, `locationId`, `address`. Optional: `pricePerSqYard`, `latitude`+`longitude`, `facing`, `approvalType`, `reraNumber`, `developerId`, `videoUrl`, `seoTitle`, `seoDescription`, `amenityIds`, `specifications`. `category` mirrors the selected property type and is never accepted from the client. `PATCH` accepts the same fields plus `isFeatured`; nullable fields accept `null` or an empty string to clear them. `amenityIds` and `specifications` replace the full list. An empty `PATCH` returns `422`.

Rules: title 5–200 characters, description 20–50000, address 5–500, price and area greater than zero, latitude −90..90, longitude −180..180, at most 50 amenities and 50 specifications with unique names. Provide latitude and longitude together. On `PATCH`, send both together, and set both to `null` to clear them. Property types must exist and be active. Invalid relations return `400` with `INVALID_PROPERTY_TYPE`, `INVALID_LOCATION`, `INVALID_DEVELOPER`, `INVALID_AMENITY` or `INVALID_AGENT`. Invalid workflow steps return `409 INVALID_STATUS_TRANSITION`. Audit entries: `property.created`, `property.updated`, `property.deleted`, `property.submitted`, `property.approved`, `property.rejected`, `property.published`, `property.status_changed`, `property.assigned`.

#### Property media

All media routes require `Authorization: Bearer <accessToken>`. Uploads use `multipart/form-data` with one file in the `file` field. Images and documents are stored in Cloudinary. Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` and optional `CLOUDINARY_FOLDER` (default `landsadda`) to enable uploads. Without the keys, upload, delete and private-document download return `503 MEDIA_NOT_CONFIGURED`.

Access:

- Upload and delete need `properties.update`. An assigned agent with `properties.update.assigned` can change media only while the property is `DRAFT`, `PENDING_APPROVAL` or `REJECTED`; other statuses return `409 INVALID_STATUS_TRANSITION`.
- List and download need `properties.read`, or `properties.read.assigned` for the assigned agent.
- Unknown properties return `404 PROPERTY_NOT_FOUND`.

File rules:

- Images: JPEG, PNG or WebP, maximum 5 MB. Cloudinary limits images to 2000 × 2000 px with automatic quality.
- Documents: PDF, DOC, DOCX, JPEG, PNG or WebP, maximum 10 MB.
- The API checks file size, declared MIME type and file signature (magic bytes). Wrong types return `415 UNSUPPORTED_MEDIA_TYPE`; oversized files return `413 FILE_TOO_LARGE`; empty files return `400 INVALID_FILE`. Multipart field and size errors from the upload middleware return `400 INVALID_UPLOAD` or `413 FILE_TOO_LARGE`.
- The first image of a property becomes primary. Uploading with `isPrimary=true` makes the new image primary and clears the old primary. Deleting the primary image promotes the next image by `sortOrder`.

| Method | Path | Notes |
| --- | --- | --- |
| `POST` | `/api/v1/properties/:id/images` | Upload an image. Fields: `file` (required), `altText` (max 255), `caption` (max 255), `isPrimary` (`true`/`false`), `sortOrder` (0–9999). Returns `201` with a `PropertyImageSummary`. |
| `DELETE` | `/api/v1/properties/:id/images/:imageId` | Delete the Cloudinary asset and the row. Returns `{ "deleted": true }`. |
| `POST` | `/api/v1/properties/:id/documents` | Upload a document. Fields: `file` (required), `title` (2–200, required), `type` (`BROCHURE`, `APPROVAL_CERTIFICATE`, `LAYOUT_PLAN`, `FLOOR_PLAN`, `LEGAL_DOCUMENT`, `OTHER`; default `OTHER`), `isPublic` (`true`/`false`; default `false`), `sortOrder` (0–9999). Returns `201` with a document summary. |
| `GET` | `/api/v1/properties/:id/documents` | List all documents of the property for management. Public property detail never includes documents. |
| `GET` | `/api/v1/properties/:id/documents/:documentId/download` | Return `{ "url": "…", "expiresInSeconds": 300 }` for a signed private-document URL, or `{ "url": "…", "expiresInSeconds": null }` for a public document. |
| `DELETE` | `/api/v1/properties/:id/documents/:documentId` | Delete the Cloudinary asset and the row. Returns `{ "deleted": true }`. |

Private documents are uploaded to Cloudinary as `raw` assets with delivery type `authenticated`; public documents use `upload`. Document response shape:

```json
{
  "id": "uuid",
  "propertyId": "uuid",
  "title": "DTCP Approval Certificate",
  "type": "LEGAL_DOCUMENT",
  "isPublic": false,
  "sortOrder": 0,
  "createdAt": "2026-06-01T10:00:00.000Z",
  "updatedAt": "2026-06-01T10:00:00.000Z"
}
```

Document responses never include the stored URL. Get a URL through the download endpoint. If Cloudinary fails on upload or delete, the API returns `502 MEDIA_STORAGE_ERROR`: a failed upload leaves no database row, and a failed delete keeps the row so the caller can retry. Audit entries: `property.image_uploaded`, `property.image_deleted`, `property.document_uploaded`, `property.document_deleted`.

### Favorites

All favorites routes require authentication and the `favorites.manage` permission (granted to the `user` role).

#### `GET /api/v1/users/me/favorites`

Returns the caller's favorites of **published** properties, newest first. Sold, rented, archived, draft or deleted properties are left out. `data` is an array of `{ favoritedAt, property }`, where `property` is a `PropertySummary`. Pagination: `page` (default 1), `limit` (default 12, max 48) in `meta.pagination`.

#### `POST /api/v1/users/me/favorites`

Body: `{ "propertyId": "uuid" }`. Only published properties can be favorited; others return `404 PROPERTY_NOT_FOUND`. The first request returns `201`:

```json
{ "success": true, "data": { "favorited": true, "favoritedAt": "2026-06-01T10:00:00.000Z", "created": true }, "meta": { "requestId": "…", "timestamp": "…" } }
```

Adding a property that is already in the caller's favorites returns `200` with `"created": false` and the original `favoritedAt`. Errors: `404 PROPERTY_NOT_FOUND`, `422 VALIDATION_ERROR`.

#### `DELETE /api/v1/users/me/favorites/:propertyId`

Idempotent. Returns `200` with `{ "removed": true }` when the favorite existed, or `{ "removed": false }` when it did not. One user cannot remove another user's favorite.

Audit entries: `favorite.added`, `favorite.removed`.

### Saved searches

All saved search routes require authentication and the `saved_searches.manage` permission (granted to the `user` role). Each saved search belongs to the caller; another user's id returns `404 SAVED_SEARCH_NOT_FOUND`. A user can keep up to 50 saved searches; one more returns `409 SAVED_SEARCH_LIMIT_REACHED`.

A saved search has this shape:

```json
{
  "id": "uuid",
  "name": "Shadnagar plots under 50 lakh",
  "filters": {
    "q": "Shadnagar",
    "category": "OPEN_PLOTS",
    "minPrice": 1000000,
    "maxPrice": 5000000,
    "sort": "price_asc"
  },
  "alertEnabled": false,
  "lastNotifiedAt": null,
  "createdAt": "2026-06-01T10:00:00.000Z",
  "updatedAt": "2026-06-01T10:00:00.000Z"
}
```

`filters` accepts only these optional keys: `q` (1–120 characters), `category`, `listingType`, `propertyTypeId` (UUID), `type` (property type slug), `locationId` (UUID), `location` (location slug; includes child locations), `developer` (developer slug), `amenities` (array of up to 10 amenity slugs; a property must have all), `minPrice`, `maxPrice`, `minArea`, `maxArea` (numbers ≥ 0), `facing`, `approvalType`, `featured` (boolean) and `sort` (any value accepted by `GET /properties`). Unknown keys return `422 VALIDATION_ERROR`. Do not send both `propertyTypeId` and `type`, or both `locationId` and `location`. `maxPrice` must be at least `minPrice`, and `maxArea` at least `minArea`. Filters are stored as JSON.

| Method | Path | Notes |
| --- | --- | --- |
| `GET` | `/api/v1/users/me/saved-searches` | List the caller's saved searches, newest first. `page` (default 1), `limit` (default 20, max 50) in `meta.pagination`. |
| `POST` | `/api/v1/users/me/saved-searches` | Body `{ "name": "…", "filters": { … }, "alertEnabled": false }`. `name` is 2–160 characters; `alertEnabled` defaults to `false`. Returns `201`. |
| `GET` | `/api/v1/users/me/saved-searches/:id` | Read one saved search. |
| `PATCH` | `/api/v1/users/me/saved-searches/:id` | Change `name`, `filters` and/or `alertEnabled`. An empty body returns `422`. |
| `DELETE` | `/api/v1/users/me/saved-searches/:id` | Delete the saved search. Returns `{ "deleted": true }`. |
| `GET` | `/api/v1/users/me/saved-searches/:id/results` | Run the stored filters through the public property list (published properties only). `page` (default 1), `limit` (default 12, max 48) in `meta.pagination`. Sort defaults to `newest` when the saved search has no `sort`. |

`alertEnabled` is stored for later notification work; sending alerts is not part of Sprint 3. Audit entries: `saved_search.created`, `saved_search.updated`, `saved_search.deleted`.

### Locations

Public location endpoints return active, non-deleted locations only. Each location has a unique SEO-friendly `slug` and its own `seoTitle` and `seoDescription`, so every location has one indexable page. Management endpoints require `Authorization: Bearer <accessToken>` and the `taxonomies.manage` permission (Admin, Manager and Super Admin roles). The `/admin/locations` screens arrive in Sprint 7 and use these endpoints.

#### Public endpoints

| Method | Path | Notes |
| --- | --- | --- |
| `GET` | `/api/v1/locations` | List active locations. Filters: `type` (`COUNTRY`, `STATE`, `DISTRICT`, `CITY`, `MANDAL`, `LOCALITY`, `VILLAGE`, `NEIGHBORHOOD`), `parentId` (UUID) or `parent` (parent slug), `featured=true|false`, `q` (matches name or slug), `page` (default 1) and `limit` (default 50, max 100). Sorted by name. Pagination in `meta.pagination`. |
| `GET` | `/api/v1/locations/featured` | Active featured locations. `limit` default 8, max 24. |
| `GET` | `/api/v1/locations/tree` | Full hierarchy of active locations as nested nodes `{ id, name, slug, type, isFeatured, children }`. |
| `GET` | `/api/v1/locations/:slug` | Public location page. Unknown, inactive or deleted slugs return `404 LOCATION_NOT_FOUND`. |

A location summary contains `id`, `parentId`, `name`, `slug`, `type`, `description`, `featuredImageUrl`, `latitude`, `longitude`, `isFeatured`, `isActive`, `seoTitle`, `seoDescription`, `createdAt` and `updatedAt`. The public detail adds:

- `breadcrumbs`: root to current location, each `{ id, name, slug, type }`.
- `children`: active child locations, each `{ id, name, slug, type, isFeatured, isActive }`.
- `publishedPropertyCount`: published properties in this location and its active child locations.

Do not send both `parentId` and `parent`. Location pages link to `GET /api/v1/properties?location=<slug>`; that filter includes child locations.

#### Management endpoints

| Method | Path | Permission | Notes |
| --- | --- | --- | --- |
| `GET` | `/api/v1/locations/id/:id` | `taxonomies.manage` | Read any non-deleted location, including inactive ones. Children include inactive locations. |
| `POST` | `/api/v1/locations` | `taxonomies.manage` | Create a location. Returns `201` with the detail. |
| `PATCH` | `/api/v1/locations/:id` | `taxonomies.manage` | Update fields, parent or type. An empty body returns `422`. |
| `DELETE` | `/api/v1/locations/:id` | `taxonomies.manage` | Soft delete. Returns `{ "deleted": true }`. |

Create body:

```json
{
  "name": "Shadnagar",
  "type": "MANDAL",
  "parentId": "uuid",
  "description": "A fast-growing mandal near Hyderabad.",
  "featuredImageUrl": "https://cdn.example.com/shadnagar.jpg",
  "latitude": 17.07,
  "longitude": 78.205,
  "isFeatured": true,
  "isActive": true,
  "seoTitle": "Open Plots and Villa Plots in Shadnagar | LANDSADDA",
  "seoDescription": "Compare approved plots in Shadnagar."
}
```

Fields: `name` (2–160), optional `slug` (2–180, lowercase letters, numbers and single hyphens), `type` (required), optional `parentId`, `description` (max 10000), `featuredImageUrl` (URL, max 1000), `latitude` + `longitude` together, `isFeatured`, `isActive`, `seoTitle` (max 200) and `seoDescription` (max 500). Without `slug`, the API builds one from the name and adds `-2`, `-3` and so on when needed. An explicit slug that is already used returns `409 SLUG_CONFLICT`.

Hierarchy rules (violations return `400 INVALID_LOCATION_PARENT`):

- A `COUNTRY` is always a top-level location (`parentId: null`).
- Every other type needs a parent. The parent must exist and have a higher level. Levels from high to low: `COUNTRY`, `STATE`, `DISTRICT`, `CITY`, `MANDAL`, `LOCALITY`, then `VILLAGE` and `NEIGHBORHOOD` (same level). Levels may be skipped (for example a `CITY` under a `STATE`).
- A location cannot move under itself or one of its children.
- A type change must still fit the parent and all child locations.

A location cannot be deleted while it has child locations (`409 LOCATION_HAS_CHILDREN`) or non-deleted properties (`409 LOCATION_IN_USE`). Audit entries: `location.created`, `location.updated`, `location.deleted`.

### Developers

Public developer endpoints return active, non-deleted developers only. Management endpoints require `taxonomies.manage`.

| Method | Path | Auth | Notes |
| --- | --- | --- | --- |
| `GET` | `/api/v1/developers` | Public | List active developers. Filters: `q` (name or slug), `featured=true|false`, `page` (default 1), `limit` (default 12, max 48). Featured developers come first, then by name. |
| `GET` | `/api/v1/developers/:slug` | Public | Developer page with `publishedPropertyCount`. Unknown, inactive or deleted slugs return `404 DEVELOPER_NOT_FOUND`. |
| `GET` | `/api/v1/developers/id/:id` | `taxonomies.manage` | Read any non-deleted developer, including inactive ones. |
| `POST` | `/api/v1/developers` | `taxonomies.manage` | Create a developer. Returns `201`. |
| `PATCH` | `/api/v1/developers/:id` | `taxonomies.manage` | Update a developer. An empty body returns `422`. |
| `DELETE` | `/api/v1/developers/:id` | `taxonomies.manage` | Soft delete. Returns `{ "deleted": true }`. |

A developer has `id`, `name`, `slug`, `description`, `logoUrl`, `coverImageUrl`, `websiteUrl`, `email`, `phone`, `foundedYear`, `headquarters`, `isFeatured`, `isActive`, `seoTitle`, `seoDescription`, `createdAt` and `updatedAt`; the public detail adds `publishedPropertyCount`. `name` is 2–180 characters; optional `slug` (2–200); `description` max 10000; URLs must be valid (images max 1000, website max 500); `email` must be valid; `phone` is an Indian mobile number (spaces and hyphens are removed); `foundedYear` is 1800–2100; `headquarters` max 200; `seoTitle` max 200; `seoDescription` max 500. Without `slug`, the API builds a unique slug from the name. An explicit slug in use returns `409 SLUG_CONFLICT`.

A developer with non-deleted properties cannot be deleted (`409 DEVELOPER_IN_USE`). Audit entries: `developer.created`, `developer.updated`, `developer.deleted`.

### Search and filters

Public search helpers for the property search box and filter panel. No authentication is needed.

#### Shareable search URLs

`GET /api/v1/properties` and saved searches share the same filter names. List filters use readable slugs (`location=shadnagar`, `type=open-plots`, `developer=sunrise-developers`, `amenities=gated-community,water-supply`), so a search is fully described by its query string. The validation package exports `serializePropertySearchQuery` to build one stable query string. It writes keys in a fixed order, joins amenity slugs with commas, encodes values and drops defaults (`sort=newest`, `page=1`, `limit=12`), so equal searches get the same URL.

```ts
import { serializePropertySearchQuery } from '@landsadda/validation';

const query = serializePropertySearchQuery({
  location: 'shadnagar',
  amenities: ['gated-community', 'water-supply'],
  minPrice: 1000000,
  maxPrice: 5000000,
  sort: 'price_asc',
});
// "location=shadnagar&amenities=gated-community,water-supply&minPrice=1000000&maxPrice=5000000&sort=price_asc"
```

The helper validates the input and throws on unknown keys, conflicting filters, bad slugs or `minPrice` > `maxPrice`. Use it for canonical links, share buttons and saved-search links.

#### `GET /api/v1/search/autocomplete`

Query: `q` (required, 2–120 characters after trim) and `limit` (1–10 per group, default 5). Returns active location suggestions (name or slug contains the text, name prefixes first) with a root-to-location `path`, and published property suggestions (same multi-word match as `GET /properties?q=`). Draft, sold, rented, archived and deleted properties never appear.

```json
{
  "success": true,
  "data": {
    "query": "sha",
    "locations": [
      {
        "id": "uuid",
        "name": "Shadnagar",
        "slug": "shadnagar",
        "type": "MANDAL",
        "path": "India > Telangana > Hyderabad > Shadnagar"
      }
    ],
    "properties": [
      {
        "id": "uuid",
        "title": "Gated Villa Plot in Shadnagar",
        "slug": "gated-villa-plot-in-shadnagar",
        "price": 4500000,
        "listingType": "SALE",
        "category": "OPEN_PLOTS",
        "location": { "id": "uuid", "name": "Shadnagar", "slug": "shadnagar" },
        "primaryImageUrl": null
      }
    ]
  },
  "meta": { "requestId": "…", "timestamp": "…" }
}
```

Errors: `422 VALIDATION_ERROR` for a missing or too-short `q`, or a `limit` outside 1–10.

#### `GET /api/v1/search/filters`

Returns filter metadata for the public search UI:

- `categories`, `listingTypes`, `facings`, `approvalTypes` and `sortOptions`: arrays of `{ value, label }`.
- `propertyTypes`: active property types `{ id, name, slug, category }`.
- `locations`: active locations `{ id, name, slug, type, parentId }`, sorted by name.
- `amenities`: active amenities `{ id, name, slug, icon, category }`.
- `priceRange` and `areaRange`: `{ min, max }` over published properties, or `null` when no published property exists.

Sort values: `newest`, `oldest`, `price_asc`, `price_desc`, `area_asc`, `area_desc`, `price_per_sq_yard_asc`, `price_per_sq_yard_desc`.

### Enquiries and leads

Every enquiry creates one lead in the same step. A lead starts as `NEW` with priority `MEDIUM`. Enquiry and lead status values are the same: `NEW`, `CONTACTED`, `FOLLOW_UP`, `INTERESTED`, `CONVERTED`, `CLOSED`. Lead priorities are `LOW`, `MEDIUM`, `HIGH`, `URGENT`.

#### `POST /api/v1/enquiries`

Public enquiry form. A valid Bearer token is optional; when present, the enquiry is linked to that user (`userId`).

Body:

```json
{
  "name": "Asha Buyer",
  "phone": "98765 43210",
  "email": "asha@example.com",
  "message": "Please share the price, approvals and site visit details.",
  "propertyId": "uuid (optional)",
  "propertyReference": "LS-1042 (optional)",
  "source": "PROPERTY_PAGE (default)",
  "website": ""
}
```

- `name` 2–120 characters; `phone` is an Indian mobile number (spaces and hyphens are removed); `email` is valid and lowercased; `message` 10–2000 characters.
- `propertyId` must reference a published, non-deleted property. Otherwise the API returns `404 PROPERTY_NOT_FOUND`. `propertyReference` is free text (max 120).
- `source` is one of `PROPERTY_PAGE`, `CONTACT_PAGE`, `HOMEPAGE_CTA`, `WHATSAPP`, `PHONE`, `WALK_IN`, `REFERRAL`, `OTHER`.
- `website` is a honeypot field. Leave it empty. A non-empty value returns `400 SPAM_DETECTED`.
- Spam protection: per-IP rate limit (`ENQUIRY_RATE_LIMIT_MAX` per `ENQUIRY_RATE_LIMIT_WINDOW_MS`, default 10 per 10 minutes, `429 RATE_LIMITED`), and a duplicate check for the same email or phone + same property (or same contact for a contact-page enquiry) inside `ENQUIRY_DUPLICATE_WINDOW_MINUTES` (default 10, `409 DUPLICATE_ENQUIRY`).
- The API stores a SHA-256 hash of the IP address and the user agent for abuse checks. Neither is returned in responses.
- The API creates an `ENQUIRY_RECEIVED` notification for each active user whose role can read leads (`leads.read` or `*`). Notification failure never loses the enquiry.

Returns `201`:

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "leadId": "uuid",
    "propertyId": "uuid or null",
    "propertyReference": null,
    "source": "PROPERTY_PAGE",
    "status": "NEW",
    "name": "Asha Buyer",
    "email": "asha@example.com",
    "phone": "9876543210",
    "message": "Please share the price, approvals and site visit details.",
    "createdAt": "2026-06-01T10:00:00.000Z"
  },
  "meta": { "requestId": "…", "timestamp": "…" }
}
```

Audit entry: `enquiry.created`.

#### `GET /api/v1/users/me/enquiries`

Requires a Bearer token. Lists the caller's enquiries, newest first, with `property` (published property summary or `null`) and `lead` (`id`, `status`, `priority`, `assignedAgent`). Query: `page` (default 1), `limit` (1–50, default 12). Returns an array with `meta.pagination`.

#### Admin enquiry endpoints

| Method | Path | Permission | Notes |
| --- | --- | --- | --- |
| `GET` | `/api/v1/admin/enquiries` | `leads.read` | Query: `q` (multi-word, matches name, email, phone, message, property reference, property title), `status`, `source`, `propertyId`, `from`, `to`, `page` (default 1), `limit` (1–100, default 20). Newest first. Returns enquiry summaries with `property` and `lead`. |
| `GET` | `/api/v1/admin/enquiries/:id` | `leads.read` | Returns the full enquiry: contact details, `property`, `user` and `lead` with `activities` (newest first). Missing id returns `404 ENQUIRY_NOT_FOUND`. |
| `POST` | `/api/v1/admin/enquiries/:id/assign` | `leads.assign` | Body `{ "agentId": "uuid or null", "priority": "LOW|MEDIUM|HIGH|URGENT (optional)" }`. `agentId` must be an active, non-deleted user with the `agent` role; otherwise `400 INVALID_AGENT`. `null` unassigns the lead. Records an `ASSIGNMENT` activity. Setting an agent creates an `ENQUIRY_ASSIGNED` notification for that agent. Audit entry: `lead.assigned`. Returns the updated lead detail. |

#### Admin lead endpoints

A lead summary has `id`, `enquiryId`, `propertyId`, `property`, `status`, `priority`, `assignedAgent` / `assignedBy` (`{ id, name, email }` or `null`), `assignedAt`, `convertedAt`, `closedAt`, `createdAt` and `updatedAt`. A lead detail adds `enquiry` (contact block) and `activities` (`id`, `leadId`, `actor`, `type`, `note`, `dueAt`, `completedAt`, `createdAt`), newest first.

| Method | Path | Permission | Notes |
| --- | --- | --- | --- |
| `GET` | `/api/v1/admin/leads` | `leads.read` | Query: `q` (multi-word across customer contact, message and property title), `status`, `priority`, `propertyId`, `assignedAgentId`, `unassigned=true|false`, `from`, `to`, `page` (default 1), `limit` (1–100, default 20). `assignedAgentId` with `unassigned=true` returns `422`. Newest first. |
| `GET` | `/api/v1/admin/leads/:id` | `leads.read` | Full lead detail. Missing id returns `404 LEAD_NOT_FOUND`. |
| `PATCH` | `/api/v1/admin/leads/:id/status` | `leads.update` | Body `{ "status": "CONTACTED", "note": "optional text" }`. Applies a status change, copies the status to the enquiry, records a `STATUS_CHANGE` activity and audit entry `lead.status_changed`. Returns the lead detail. |
| `POST` | `/api/v1/admin/leads/:id/activities` | `leads.update` | Body `{ "type": "CALL", "note": "…", "dueAt": "ISO date (optional)", "completedAt": "ISO date (optional)" }`. Returns the created activity with `201`. Audit entry: `lead.activity_added`. |

Allowed lead status changes (all other changes, including the same status, return `409 INVALID_STATUS_TRANSITION`):

| From | Allowed next statuses |
| --- | --- |
| `NEW` | `CONTACTED`, `FOLLOW_UP`, `CLOSED` |
| `CONTACTED` | `FOLLOW_UP`, `INTERESTED`, `CONVERTED`, `CLOSED` |
| `FOLLOW_UP` | `CONTACTED`, `INTERESTED`, `CONVERTED`, `CLOSED` |
| `INTERESTED` | `FOLLOW_UP`, `CONVERTED`, `CLOSED` |
| `CONVERTED` | `CLOSED` |
| `CLOSED` | `CONTACTED`, `FOLLOW_UP`, `INTERESTED` |

Status timestamps: `convertedAt` is set the first time the lead becomes `CONVERTED` and is kept after later changes. `closedAt` is set when the lead becomes `CLOSED` and cleared when the lead is reopened. A status change without `note` stores `Status changed from <old> to <new>` as the activity note.

Activity types that staff may add: `NOTE`, `CALL`, `EMAIL`, `WHATSAPP`, `MEETING`, `SITE_VISIT`, `FOLLOW_UP`. `STATUS_CHANGE` and `ASSIGNMENT` are system generated. An activity needs a `note`, `dueAt` or `completedAt`. `NOTE` needs a `note`. `FOLLOW_UP` needs a `dueAt`. Notes are max 2000 characters.

#### Agent lead endpoints

Agents only see and update leads assigned to themselves. Another agent's lead returns `404 LEAD_NOT_FOUND`.

| Method | Path | Permission | Notes |
| --- | --- | --- | --- |
| `GET` | `/api/v1/agent/leads` | `leads.read.assigned` | Query: `q`, `status`, `priority`, `propertyId`, `from`, `to`, `page` (default 1), `limit` (1–50, default 20). Newest first. |
| `GET` | `/api/v1/agent/leads/:id` | `leads.read.assigned` | Lead detail for an assigned lead. |
| `POST` | `/api/v1/agent/leads/:id/activities` | `leads.update.assigned` | Same body and rules as the admin activity endpoint. Returns `201`. |

### Property views and recently viewed

#### `POST /api/v1/properties/:id/views`

Public view tracking. A valid Bearer token is optional; signed-in views are linked to the user. Body is optional:

```json
{ "visitorId": "anonymous-id-12345", "referrer": "https://example.com/search" }
```

- `visitorId` is optional, 8–64 characters, letters, numbers, `.`, `_` and `-` only.
- `referrer` is an optional valid URL (max 1000).
- The property must be published and not deleted. Otherwise `404 PROPERTY_NOT_FOUND`.
- The API stores the time, a SHA-256 hash of the IP address, the user agent and the optional visitor fields.

Returns `201`: `{ "recorded": true, "viewedAt": "2026-06-01T10:00:00.000Z" }`.

#### `GET /api/v1/users/me/recently-viewed`

Requires a Bearer token. Query: `limit` (1–24, default 12). Returns the newest view per published property, newest first, without duplicates. Each item is `{ "viewedAt": "…", "property": { … } }` using the public property summary. Archived, sold, rented, draft and deleted properties are left out.

### Notifications

Signed-in users read their own notification inbox. Items have `id`, `type` (`ENQUIRY_RECEIVED`, `ENQUIRY_ASSIGNED`, …), `title`, `message`, `data`, `readAt` and `createdAt`.

| Method | Path | Notes |
| --- | --- | --- |
| `GET` | `/api/v1/users/me/notifications` | Query: `unreadOnly=true|false`, `page` (default 1), `limit` (1–50, default 20). Newest first, with `meta.pagination`. `unreadCount` is not returned in meta; use `unreadOnly=true` to filter. |
| `PATCH` | `/api/v1/users/me/notifications/:id/read` | Marks one notification read. Idempotent. Another user's or unknown id returns `404 NOTIFICATION_NOT_FOUND`. |
| `POST` | `/api/v1/users/me/notifications/read-all` | Marks every unread notification of the caller read. Returns `{ "updated": 2 }`. |

New enquiries notify active users who can read leads (`ENQUIRY_RECEIVED`). Lead assignment notifies the assigned agent (`ENQUIRY_ASSIGNED`). No push, email or SMS delivery is connected yet.

## Planned endpoints

These are part of the product contract and will be implemented in the listed sprint. They are **not** available yet.

| Area | Endpoints | Sprint |
| --- | --- | --- |
| Admin | `GET /admin/dashboard`, CRUD for users, agents, properties, amenities, media, banners, SEO and settings, `GET /admin/reports`, `GET /admin/audit-logs`, role and permission management. Location and developer management APIs are live at `/locations` and `/developers` since Sprint 4. Enquiry and lead APIs are live since Sprint 5. The `/admin/` screens arrive in Sprint 7. | 7 |
| Agent | `GET /agent/properties`, `PATCH /agent/properties/:id`, `GET /agent/profile`, `PATCH /agent/profile`. Lead endpoints (`GET /agent/leads`, `GET /agent/leads/:id`, `POST /agent/leads/:id/activities`) are live since Sprint 5. | 7 |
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
- Property module: `apps/api/src/modules/properties/`
- Media modules: `apps/api/src/modules/media/` (routes, service, Prisma repository, Cloudinary storage adapter)
- Engagement modules: `apps/api/src/modules/favorites/`, `apps/api/src/modules/saved-searches/`
- Location, developer and search modules: `apps/api/src/modules/locations/`, `apps/api/src/modules/developers/`, `apps/api/src/modules/search/`
- Enquiry, lead, view and notification modules: `apps/api/src/modules/leads/`, `apps/api/src/modules/views/`, `apps/api/src/modules/notifications/`
- Auth middleware: `apps/api/src/middleware/authenticate.ts`
- Error handling: `apps/api/src/middleware/error-handler.ts`
- Shared contracts: `packages/shared-types/src/index.ts`
- Shared validation: `packages/validation/src/index.ts`
- Tests: `apps/api/tests/health.test.ts`, `apps/api/tests/auth.test.ts`, `apps/api/tests/otp.test.ts`, `apps/api/tests/properties.test.ts`, `apps/api/tests/properties.repository.test.ts`, `apps/api/tests/properties.repository.mysql.test.ts`, `apps/api/tests/media.test.ts`, `apps/api/tests/favorites.test.ts`, `apps/api/tests/saved-searches.test.ts`, `apps/api/tests/engagement.repository.test.ts`, `apps/api/tests/cloudinary.storage.test.ts`, `apps/api/tests/locations.test.ts`, `apps/api/tests/developers.test.ts`, `apps/api/tests/search.test.ts`, `apps/api/tests/taxonomy.repository.test.ts`, `apps/api/tests/leads.test.ts`, `apps/api/tests/leads.repository.test.ts`
