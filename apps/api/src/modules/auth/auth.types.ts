import type {
  AuthSession,
  AuthUser,
  LogoutResult,
  PasswordChangeResult,
  RoleSummary,
} from '@landsadda/shared-types';
import type {
  ChangePasswordInput,
  LoginInput,
  RegisterInput,
  UpdateProfileInput,
} from '@landsadda/validation';
import type { UserStatus } from '@prisma/client';

export const JWT_ISSUER = 'landsadda-api';
export const JWT_AUDIENCE = 'landsadda-web';

/** Request details stored with tokens and audit logs. */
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

export interface NewRefreshToken {
  id: string;
  userId: string;
  tokenHash: string;
  familyId: string;
  expiresAt: Date;
  ipAddress: string | null;
  userAgent: string | null;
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
  listRoles(): Promise<RoleSummary[]>;
}
