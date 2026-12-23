import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import type {
  AuthSession,
  AuthTokens,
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
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { logger } from '../../config/logger';
import { AppError } from '../../utils/app-error';
import { hasPermission } from './auth.permissions';
import {
  JWT_AUDIENCE,
  JWT_ISSUER,
  type AccountRecord,
  type AuditLogEntry,
  type AuthenticatedUser,
  type AuthService,
  type AuthServiceOptions,
  type ProfileUpdateData,
  type RequestContext,
} from './auth.types';

// Used to keep response time similar when an email is not registered.
const DUMMY_PASSWORD_HASH = bcrypt.hashSync('landsadda-timing-equaliser', 10);
const REFRESH_TOKEN_BYTES = 48;
const AGENT_ROLE_SLUGS = new Set(['agent', 'manager', 'admin', 'super-admin']);
const AGENT_PROFILE_FIELDS: Array<keyof UpdateProfileInput> = [
  'agencyName',
  'agentTitle',
  'agentLicenseNumber',
  'agentSpecialties',
];

function collectPermissions(account: AccountRecord): string[] {
  const permissions = new Set<string>();

  for (const role of account.roles) {
    for (const permission of role.permissions) {
      permissions.add(permission);
    }
  }

  return [...permissions];
}

function toAuthUser(account: AccountRecord): AuthUser {
  return {
    id: account.id,
    name: account.name,
    email: account.email,
    phone: account.phone,
    status: account.status,
    emailVerifiedAt: account.emailVerifiedAt?.toISOString() ?? null,
    phoneVerifiedAt: account.phoneVerifiedAt?.toISOString() ?? null,
    avatarUrl: account.avatarUrl,
    bio: account.bio,
    agencyName: account.agencyName,
    agentTitle: account.agentTitle,
    agentLicenseNumber: account.agentLicenseNumber,
    agentSpecialties: account.agentSpecialties,
    lastLoginAt: account.lastLoginAt?.toISOString() ?? null,
    createdAt: account.createdAt.toISOString(),
    updatedAt: account.updatedAt.toISOString(),
    roles: account.roles.map((role) => ({ slug: role.slug, name: role.name })),
    permissions: collectPermissions(account),
  };
}

function toAuthenticatedUser(account: AccountRecord): AuthenticatedUser {
  return {
    id: account.id,
    name: account.name,
    email: account.email,
    status: account.status,
    roles: account.roles.map((role) => role.slug),
    permissions: collectPermissions(account),
  };
}

/** Stores Indian mobile numbers in one canonical form: +91 followed by 10 digits. */
function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  return `+91${digits.slice(-10)}`;
}

export function createAuthService(options: AuthServiceOptions): AuthService {
  const {
    repository,
    accessSecret,
    refreshSecret,
    accessTtlSeconds,
    refreshTtlDays,
    bcryptRounds,
  } = options;
  const now = options.now ?? ((): Date => new Date());

  const hashRefreshToken = (token: string): string =>
    createHmac('sha256', refreshSecret).update(token).digest('hex');

  const signAccessToken = (account: AccountRecord): string =>
    jwt.sign(
      { sub: account.id, roles: account.roles.map((role) => role.slug), type: 'access' },
      accessSecret,
      {
        algorithm: 'HS256',
        expiresIn: accessTtlSeconds,
        issuer: JWT_ISSUER,
        audience: JWT_AUDIENCE,
      },
    );

  const recordAudit = async (entry: AuditLogEntry): Promise<void> => {
    try {
      await repository.recordAuditLog(entry);
    } catch (error) {
      logger.warn({ err: error }, 'Failed to write audit log entry');
    }
  };

  const buildTokens = (
    account: AccountRecord,
    refreshToken: string,
    refreshTokenExpiresAt: Date,
  ): AuthTokens => ({
    accessToken: signAccessToken(account),
    refreshToken,
    tokenType: 'Bearer',
    accessTokenExpiresIn: accessTtlSeconds,
    refreshTokenExpiresAt: refreshTokenExpiresAt.toISOString(),
  });

  const issueSession = async (
    account: AccountRecord,
    context: RequestContext,
  ): Promise<AuthSession> => {
    const issuedAt = now();
    const refreshToken = randomBytes(REFRESH_TOKEN_BYTES).toString('base64url');
    const expiresAt = new Date(issuedAt.getTime() + refreshTtlDays * 86_400_000);

    await repository.createRefreshToken({
      id: randomUUID(),
      userId: account.id,
      tokenHash: hashRefreshToken(refreshToken),
      familyId: randomUUID(),
      expiresAt,
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
    });

    return {
      user: toAuthUser(account),
      tokens: buildTokens(account, refreshToken, expiresAt),
    };
  };

  const requireAccount = async (userId: string): Promise<AccountRecord> => {
    const account = await repository.findUserById(userId);

    if (!account || account.deletedAt) {
      throw new AppError(404, 'USER_NOT_FOUND', 'User account was not found.');
    }

    return account;
  };

  const auditContext = (context: RequestContext) => ({
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
    requestId: context.requestId,
  });

  return {
    async register(input: RegisterInput, context: RequestContext): Promise<AuthSession> {
      const existing = await repository.findUserByEmail(input.email);

      if (existing) {
        throw new AppError(
          409,
          'EMAIL_IN_USE',
          'An account with this email address already exists.',
        );
      }

      const passwordHash = await bcrypt.hash(input.password, bcryptRounds);
      const phone = input.phone ? normalizePhone(input.phone) : null;

      const account = await repository.createUser({
        name: input.name,
        email: input.email,
        phone,
        passwordHash,
        roleSlug: 'user',
      });

      await recordAudit({
        userId: account.id,
        action: 'auth.register',
        entityType: 'user',
        entityId: account.id,
        newValues: { email: account.email, roles: ['user'] },
        ...auditContext(context),
      });

      return issueSession(account, context);
    },

    async login(input: LoginInput, context: RequestContext): Promise<AuthSession> {
      const account = await repository.findUserByEmail(input.email);

      if (!account) {
        // Equalise response time with the wrong-password branch.
        await bcrypt.compare(input.password, DUMMY_PASSWORD_HASH);
        throw new AppError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.');
      }

      const passwordMatches = await bcrypt.compare(input.password, account.passwordHash);

      if (!passwordMatches || account.deletedAt) {
        throw new AppError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.');
      }

      if (account.status !== 'ACTIVE') {
        throw new AppError(
          403,
          'ACCOUNT_INACTIVE',
          'This account is not active. Please contact support.',
        );
      }

      const loginAt = now();
      await repository.touchLastLogin(account.id, loginAt);
      account.lastLoginAt = loginAt;

      await recordAudit({
        userId: account.id,
        action: 'auth.login',
        entityType: 'user',
        entityId: account.id,
        ...auditContext(context),
      });

      return issueSession(account, context);
    },

    async refresh(refreshToken: string, context: RequestContext): Promise<AuthSession> {
      const currentTime = now();
      const record = await repository.findRefreshTokenByHash(hashRefreshToken(refreshToken));

      if (!record) {
        throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'The refresh token is not valid.');
      }

      // A token that was already rotated or revoked must never be accepted again.
      // Revoke the whole family because the token may have been stolen.
      if (record.revokedAt) {
        await repository.revokeFamily(record.familyId, currentTime);
        await recordAudit({
          userId: record.userId,
          action: 'auth.refresh_token_reused',
          entityType: 'refresh_token',
          entityId: record.id,
          ...auditContext(context),
        });

        throw new AppError(
          401,
          'REFRESH_TOKEN_REUSED',
          'This refresh token was already used. Please sign in again.',
        );
      }

      if (record.expiresAt.getTime() <= currentTime.getTime()) {
        await repository.revokeRefreshToken(record.id, currentTime);
        throw new AppError(
          401,
          'REFRESH_TOKEN_EXPIRED',
          'The refresh token has expired. Please sign in again.',
        );
      }

      const account = await repository.findUserById(record.userId);

      if (!account || account.deletedAt) {
        throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'The refresh token is not valid.');
      }

      if (account.status !== 'ACTIVE') {
        throw new AppError(
          403,
          'ACCOUNT_INACTIVE',
          'This account is not active. Please contact support.',
        );
      }

      const nextToken = randomBytes(REFRESH_TOKEN_BYTES).toString('base64url');
      const nextExpiresAt = new Date(currentTime.getTime() + refreshTtlDays * 86_400_000);

      const rotated = await repository.rotateRefreshToken(
        record.id,
        {
          id: randomUUID(),
          userId: account.id,
          tokenHash: hashRefreshToken(nextToken),
          familyId: record.familyId,
          expiresAt: nextExpiresAt,
          ipAddress: context.ipAddress,
          userAgent: context.userAgent,
        },
        currentTime,
      );

      if (!rotated) {
        await repository.revokeFamily(record.familyId, currentTime);
        await recordAudit({
          userId: account.id,
          action: 'auth.refresh_token_reused',
          entityType: 'refresh_token',
          entityId: record.id,
          ...auditContext(context),
        });

        throw new AppError(
          401,
          'REFRESH_TOKEN_REUSED',
          'This refresh token was already used. Please sign in again.',
        );
      }

      return {
        user: toAuthUser(account),
        tokens: buildTokens(account, nextToken, nextExpiresAt),
      };
    },

    async logout(refreshToken: string | null, context: RequestContext): Promise<LogoutResult> {
      if (refreshToken) {
        const record = await repository.findRefreshTokenByHash(hashRefreshToken(refreshToken));

        if (record) {
          await repository.revokeFamily(record.familyId, now());
          await recordAudit({
            userId: record.userId,
            action: 'auth.logout',
            entityType: 'refresh_token',
            entityId: record.id,
            ...auditContext(context),
          });
        }
      }

      // Logout is idempotent: an unknown or already revoked token is not an error.
      return { loggedOut: true };
    },

    verifyAccessToken(token: string): { userId: string } {
      try {
        const payload = jwt.verify(token, accessSecret, {
          algorithms: ['HS256'],
          issuer: JWT_ISSUER,
          audience: JWT_AUDIENCE,
        });

        if (
          typeof payload === 'string' ||
          payload.type !== 'access' ||
          typeof payload.sub !== 'string'
        ) {
          throw new Error('Unexpected access token payload');
        }

        return { userId: payload.sub };
      } catch (error) {
        if (error instanceof jwt.TokenExpiredError) {
          throw new AppError(401, 'TOKEN_EXPIRED', 'The access token has expired.');
        }

        throw new AppError(401, 'INVALID_TOKEN', 'The access token is not valid.');
      }
    },

    async getAuthenticatedUser(userId: string): Promise<AuthenticatedUser | null> {
      const account = await repository.findUserById(userId);

      if (!account || account.deletedAt || account.status !== 'ACTIVE') {
        return null;
      }

      return toAuthenticatedUser(account);
    },

    async getProfile(userId: string): Promise<AuthUser> {
      return toAuthUser(await requireAccount(userId));
    },

    async updateProfile(
      userId: string,
      input: UpdateProfileInput,
      context: RequestContext,
    ): Promise<AuthUser> {
      const account = await requireAccount(userId);
      const wantsAgentFields = AGENT_PROFILE_FIELDS.some((field) => input[field] !== undefined);
      const canEditAgentFields =
        account.roles.some((role) => AGENT_ROLE_SLUGS.has(role.slug)) ||
        hasPermission({ permissions: collectPermissions(account) }, '*');

      if (wantsAgentFields && !canEditAgentFields) {
        throw new AppError(
          403,
          'AGENT_PROFILE_FORBIDDEN',
          'Only agent accounts can change agent profile fields.',
        );
      }

      const data: ProfileUpdateData = {};

      if (input.name !== undefined) data.name = input.name;
      if (input.phone !== undefined) {
        data.phone = input.phone === null || input.phone === undefined ? input.phone : normalizePhone(input.phone);
      }
      if (input.avatarUrl !== undefined) data.avatarUrl = input.avatarUrl;
      if (input.bio !== undefined) data.bio = input.bio;
      if (input.agencyName !== undefined) data.agencyName = input.agencyName;
      if (input.agentTitle !== undefined) data.agentTitle = input.agentTitle;
      if (input.agentLicenseNumber !== undefined) data.agentLicenseNumber = input.agentLicenseNumber;
      if (input.agentSpecialties !== undefined) data.agentSpecialties = input.agentSpecialties;

      const updated = await repository.updateProfile(account.id, data);

      await recordAudit({
        userId: account.id,
        action: 'user.profile_updated',
        entityType: 'user',
        entityId: account.id,
        newValues: { fields: Object.keys(data) },
        ...auditContext(context),
      });

      return toAuthUser(updated);
    },

    async changePassword(
      userId: string,
      input: ChangePasswordInput,
      context: RequestContext,
    ): Promise<PasswordChangeResult> {
      const account = await requireAccount(userId);
      const matches = await bcrypt.compare(input.currentPassword, account.passwordHash);

      if (!matches) {
        throw new AppError(401, 'INVALID_CURRENT_PASSWORD', 'The current password is incorrect.');
      }

      const passwordHash = await bcrypt.hash(input.newPassword, bcryptRounds);
      const changedAt = now();

      await repository.updatePassword(account.id, passwordHash);
      // Close every active session so a stolen refresh token stops working.
      await repository.revokeAllUserTokens(account.id, changedAt);

      await recordAudit({
        userId: account.id,
        action: 'user.password_changed',
        entityType: 'user',
        entityId: account.id,
        ...auditContext(context),
      });

      return { passwordChanged: true };
    },

    async listRoles(): Promise<RoleSummary[]> {
      return repository.listRoles();
    },
  };
}
