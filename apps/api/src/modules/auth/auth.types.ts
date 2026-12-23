import type {
  AuthSession,
  AuthUser,
  LogoutResult,
  OtpChannelValue,
  OtpPurposeValue,
  OtpRequestResult,
  OtpVerifyResult,
  PasswordChangeResult,
  PasswordResetResult,
  RoleSummary,
} from '@landsadda/shared-types';
import type {
  ChangePasswordInput,
  ForgotPasswordInput,
  LoginInput,
  OtpRequestInput,
  OtpVerifyInput,
  RegisterInput,
  ResetPasswordInput,
  UpdateProfileInput,
} from '@landsadda/validation';
import type { UserStatus } from '@prisma/client';

export const JWT_ISSUER = 'landsadda-api';
export const JWT_AUDIENCE = 'landsadda-web';

/** Request details stored with tokens, OTPs and audit logs. */
export interface RequestContext {
  ipAddress: string | null;
  userAgent: string | null;
  requestId: string | null;
}

export interface AccountRole {
  slug: string;
  name: string;
  permissions: string[];
}

/** Internal user record. The password hash never leaves the service layer. */
export interface AccountRecord {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  passwordHash: string;
  status: UserStatus;
  emailVerifiedAt: Date | null;
  phoneVerifiedAt: Date | null;
  avatarUrl: string | null;
  bio: string | null;
  agencyName: string | null;
  agentTitle: string | null;
  agentLicenseNumber: string | null;
  agentSpecialties: string[] | null;
  lastLoginAt: Date | null;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  roles: AccountRole[];
}

export interface RefreshTokenRecord {
  id: string;
  userId: string;
  tokenHash: string;
  familyId: string;
  expiresAt: Date;
  revokedAt: Date | null;
}

export interface NewRefreshToken {
  id: string;
  userId: string;
  tokenHash: string;
  familyId: string;
  expiresAt: Date;
  ipAddress: string | null;
  userAgent: string | null;
}

export interface NewOtp {
  id: string;
  userId: string | null;
  identifier: string;
  channel: OtpChannelValue;
  purpose: OtpPurposeValue;
  codeHash: string;
  expiresAt: Date;
  ipHash: string | null;
}

export interface OtpRecord {
  id: string;
  userId: string | null;
  identifier: string;
  channel: OtpChannelValue;
  purpose: OtpPurposeValue;
  codeHash: string;
  expiresAt: Date;
  consumedAt: Date | null;
  attempts: number;
}

/** Plain code handed to the delivery adapter. Never stored or logged in production. */
export interface OtpDeliveryMessage {
  identifier: string;
  channel: OtpChannelValue;
  purpose: OtpPurposeValue;
  code: string;
  expiresAt: Date;
}

export interface CreateUserInput {
  name: string;
  email: string;
  phone: string | null;
  passwordHash: string;
  roleSlug: string;
}

export interface ProfileUpdateData {
  name?: string;
  phone?: string | null;
  avatarUrl?: string | null;
  bio?: string | null;
  agencyName?: string | null;
  agentTitle?: string | null;
  agentLicenseNumber?: string | null;
  agentSpecialties?: string[] | null;
}

export interface AuditLogEntry {
  userId: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  newValues?: Record<string, unknown> | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  requestId?: string | null;
}

export interface StoredRole {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  permissions: string[];
  isSystem: boolean;
}

/** Data access contract for the identity module. Implemented with Prisma and with an in-memory fake for tests. */
export interface AuthRepository {
  findUserByEmail(email: string): Promise<AccountRecord | null>;
  findUserByPhone(phone: string): Promise<AccountRecord | null>;
  findUserById(id: string): Promise<AccountRecord | null>;
  createUser(input: CreateUserInput): Promise<AccountRecord>;
  updateProfile(userId: string, data: ProfileUpdateData): Promise<AccountRecord>;
  updatePassword(userId: string, passwordHash: string): Promise<void>;
  touchLastLogin(userId: string, at: Date): Promise<void>;
  createRefreshToken(token: NewRefreshToken): Promise<void>;
  findRefreshTokenByHash(tokenHash: string): Promise<RefreshTokenRecord | null>;
  /** Atomically revokes the old token and stores its replacement. Returns false when the old token was already revoked. */
  rotateRefreshToken(oldTokenId: string, replacement: NewRefreshToken, at: Date): Promise<boolean>;
  revokeRefreshToken(id: string, at: Date): Promise<void>;
  revokeFamily(familyId: string, at: Date): Promise<void>;
  revokeAllUserTokens(userId: string, at: Date): Promise<void>;
  createOtp(otp: NewOtp): Promise<void>;
  /** Marks every unconsumed OTP for the identifier, purpose and channel as consumed. */
  invalidateActiveOtps(
    identifier: string,
    purpose: OtpPurposeValue,
    channel: OtpChannelValue,
    at: Date,
  ): Promise<void>;
  /** Returns the newest OTP for the identifier, purpose and channel, consumed or not. */
  findLatestOtp(
    identifier: string,
    purpose: OtpPurposeValue,
    channel: OtpChannelValue,
  ): Promise<OtpRecord | null>;
  incrementOtpAttempts(id: string): Promise<number>;
  /** Marks the OTP consumed. Returns false when it was already consumed. */
  consumeOtp(id: string, at: Date): Promise<boolean>;
  /** Sets emailVerifiedAt and activates a PENDING_VERIFICATION account. */
  verifyEmail(userId: string, at: Date): Promise<AccountRecord>;
  /** Sets phoneVerifiedAt. */
  verifyPhone(userId: string, at: Date): Promise<AccountRecord>;
  listRoles(): Promise<StoredRole[]>;
  recordAuditLog(entry: AuditLogEntry): Promise<void>;
}

/** Verified request principal attached to `req.user`. */
export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
  status: UserStatus;
  roles: string[];
  permissions: string[];
}

export interface AuthServiceOptions {
  repository: AuthRepository;
  accessSecret: string;
  refreshSecret: string;
  accessTtlSeconds: number;
  refreshTtlDays: number;
  bcryptRounds: number;
  /** OTP lifetime in seconds. Defaults to 600. */
  otpTtlSeconds?: number;
  /** Wrong-code attempt limit per OTP. Defaults to 5. */
  otpMaxAttempts?: number;
  /** Returns the plain OTP as `devCode` so local development works without a mail or SMS provider. */
  exposeDevCodes?: boolean;
  /** Delivery adapter for OTP messages. Defaults to logging. */
  sendOtp?: (message: OtpDeliveryMessage) => Promise<void> | void;
  /** Clock override for tests. */
  now?: () => Date;
}

export interface AuthService {
  register(input: RegisterInput, context: RequestContext): Promise<AuthSession>;
  login(input: LoginInput, context: RequestContext): Promise<AuthSession>;
  refresh(refreshToken: string, context: RequestContext): Promise<AuthSession>;
  logout(refreshToken: string | null, context: RequestContext): Promise<LogoutResult>;
  verifyAccessToken(token: string): { userId: string };
  getAuthenticatedUser(userId: string): Promise<AuthenticatedUser | null>;
  getProfile(userId: string): Promise<AuthUser>;
  updateProfile(userId: string, input: UpdateProfileInput, context: RequestContext): Promise<AuthUser>;
  changePassword(
    userId: string,
    input: ChangePasswordInput,
    context: RequestContext,
  ): Promise<PasswordChangeResult>;
  requestOtp(input: OtpRequestInput, context: RequestContext): Promise<OtpRequestResult>;
  verifyOtp(input: OtpVerifyInput, context: RequestContext): Promise<OtpVerifyResult>;
  forgotPassword(input: ForgotPasswordInput, context: RequestContext): Promise<OtpRequestResult>;
  resetPassword(input: ResetPasswordInput, context: RequestContext): Promise<PasswordResetResult>;
  listRoles(): Promise<RoleSummary[]>;
}
