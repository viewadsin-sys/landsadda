/**
 * Shared API contracts for LANDSADDA.
 *
 * Keep this package free of runtime dependencies so that both the Express API
 * and the React app can import the same contracts.
 */

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface ApiMeta {
  requestId: string;
  timestamp: string;
  pagination?: PaginationMeta;
}

export interface ApiSuccess<T> {
  success: true;
  data: T;
  meta: ApiMeta;
}

export interface ApiErrorBody {
  code: string;
  message: string;
  details?: unknown;
}

export interface ApiFailure {
  success: false;
  error: ApiErrorBody;
  meta: ApiMeta;
}

export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;

/* -------------------------------------------------------------------------- */
/*                                   Health                                   */
/* -------------------------------------------------------------------------- */

export type DependencyState = 'up' | 'down' | 'skipped';

export interface DependencyHealth {
  status: DependencyState;
  /** Round-trip check time in milliseconds. Null when the check was skipped. */
  latencyMs: number | null;
}

/** Payload of GET /api/v1/health (liveness). This check never touches the database. */
export interface LivenessPayload {
  status: 'ok';
  service: 'landsadda-api';
  version: string;
  environment: string;
  timestamp: string;
  uptimeSeconds: number;
}

/** Payload of GET /api/v1/health/ready (readiness). */
export interface ReadinessPayload {
  status: 'ok' | 'not_ready';
  version: string;
  timestamp: string;
  uptimeSeconds: number;
  checks: {
    database: DependencyHealth;
    redis: DependencyHealth;
  };
}

/**
 * Body of GET /api/v1/health/ready. HTTP status is 200 when ready and 503 when not.
 * It intentionally carries `data` even on 503 so monitors and the website can show
 * which dependency failed.
 */
export interface ReadinessResponse {
  success: boolean;
  data: ReadinessPayload;
  meta: ApiMeta;
}

/** Combined health view returned by the public website status card. */
export interface PlatformHealthOverview {
  liveness: LivenessPayload | null;
  readiness: ReadinessPayload | null;
  apiReachable: boolean;
  checkedAt: string;
}

/* -------------------------------------------------------------------------- */
/*                              Authentication                                */
/* -------------------------------------------------------------------------- */

export type UserStatusValue = 'ACTIVE' | 'INACTIVE' | 'SUSPENDED' | 'PENDING_VERIFICATION';

export interface AuthRoleSummary {
  slug: string;
  name: string;
}

/** Safe user view returned by auth and profile endpoints. Never contains secrets. */
export interface AuthUser {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  status: UserStatusValue;
  emailVerifiedAt: string | null;
  phoneVerifiedAt: string | null;
  avatarUrl: string | null;
  bio: string | null;
  agencyName: string | null;
  agentTitle: string | null;
  agentLicenseNumber: string | null;
  agentSpecialties: string[] | null;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
  roles: AuthRoleSummary[];
  /** Effective permission list. `*` means every permission. */
  permissions: string[];
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  tokenType: 'Bearer';
  /** Lifetime of the access token in seconds. */
  accessTokenExpiresIn: number;
  /** ISO timestamp when the refresh token stops working. */
  refreshTokenExpiresAt: string;
}

export interface AuthSession {
  user: AuthUser;
  tokens: AuthTokens;
}

export interface LogoutResult {
  loggedOut: boolean;
}

export interface PasswordChangeResult {
  passwordChanged: boolean;
}

export interface RoleSummary {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  permissions: string[];
  isSystem: boolean;
}

/* -------------------------------------------------------------------------- */
/*                          OTP and password recovery                          */
/* -------------------------------------------------------------------------- */

export type OtpChannelValue = 'EMAIL' | 'SMS';

export type OtpPurposeValue =
  | 'EMAIL_VERIFICATION'
  | 'PHONE_VERIFICATION'
  | 'PASSWORD_RESET'
  | 'LOGIN';

export interface OtpRequestResult {
  requested: true;
  expiresInSeconds: number;
  /**
   * Only returned outside production when the server is configured to expose
   * development codes. No email or SMS provider is connected yet.
   */
  devCode?: string;
}

export interface OtpVerifyResult {
  verified: true;
  purpose: OtpPurposeValue;
  user: AuthUser;
  /** Present only for the LOGIN purpose. */
  tokens?: AuthTokens;
}

export interface PasswordResetResult {
  passwordReset: boolean;
}
