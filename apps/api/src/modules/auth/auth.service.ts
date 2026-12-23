import { createHmac, randomBytes, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import type {
  AuthSession,
  AuthTokens,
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
  type OtpDeliveryMessage,
  type OtpRecord,
  type ProfileUpdateData,
  type RequestContext,
} from './auth.types';

const REFRESH_TOKEN_BYTES = 48;
const DEFAULT_OTP_TTL_SECONDS = 600;
const DEFAULT_OTP_MAX_ATTEMPTS = 5;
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

function normalizeOtpIdentifier(identifier: string, channel: OtpChannelValue): string {
  return channel === 'EMAIL' ? identifier.trim().toLowerCase() : normalizePhone(identifier);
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
  const otpTtlSeconds = options.otpTtlSeconds ?? DEFAULT_OTP_TTL_SECONDS;
  const otpMaxAttempts = options.otpMaxAttempts ?? DEFAULT_OTP_MAX_ATTEMPTS;
  const exposeDevCodes = options.exposeDevCodes ?? false;

  // Built with the configured work factor so a login for an unknown email does
  // the same bcrypt work as a login for an existing email.
  const dummyPasswordHash = bcrypt.hashSync(randomBytes(32).toString('hex'), bcryptRounds);

  const defaultSendOtp = async (message: OtpDeliveryMessage): Promise<void> => {
    if (exposeDevCodes) {
      logger.info(
        {
          identifier: message.identifier,
          channel: message.channel,
          purpose: message.purpose,
          code: message.code,
          expiresAt: message.expiresAt.toISOString(),
        },
        'OTP generated. No email or SMS provider is configured; the code is returned as devCode outside production.',
      );
      return;
    }

    // Never log the code when it is not explicitly a development environment.
    logger.warn(
      { identifier: message.identifier, channel: message.channel, purpose: message.purpose },
      'OTP generated but no email or SMS provider is configured',
    );
  };
  const sendOtp = options.sendOtp ?? defaultSendOtp;

  const hashRefreshToken = (token: string): string =>
    createHmac('sha256', refreshSecret).update(token).digest('hex');

  const hashOtpCode = (purpose: OtpPurposeValue, identifier: string, code: string): string =>
    createHmac('sha256', refreshSecret).update(`otp:${purpose}:${identifier}:${code}`).digest('hex');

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

  /** Creates a fresh 6-digit code, invalidates earlier codes and hands it to the delivery adapter. */
  const issueOtp = async (input: {
    userId: string;
    identifier: string;
    channel: OtpChannelValue;
    purpose: OtpPurposeValue;
    context: RequestContext;
  }): Promise<OtpRequestResult> => {
    const code = randomInt(0, 1_000_000).toString().padStart(6, '0');
    const createdAt = now();
    const expiresAt = new Date(createdAt.getTime() + otpTtlSeconds * 1000);
    const ipHash = input.context.ipAddress
      ? createHmac('sha256', refreshSecret).update(input.context.ipAddress).digest('hex')
      : null;

    await repository.invalidateActiveOtps(input.identifier, input.purpose, input.channel, createdAt);
    await repository.createOtp({
      id: randomUUID(),
      userId: input.userId,
      identifier: input.identifier,
      channel: input.channel,
      purpose: input.purpose,
      codeHash: hashOtpCode(input.purpose, input.identifier, code),
      expiresAt,
      ipHash,
    });

    try {
      await sendOtp({
        identifier: input.identifier,
        channel: input.channel,
        purpose: input.purpose,
        code,
        expiresAt,
      });
    } catch (error) {
      logger.warn({ err: error, purpose: input.purpose }, 'OTP delivery adapter failed');
    }

    return {
      requested: true,
      expiresInSeconds: otpTtlSeconds,
      ...(exposeDevCodes ? { devCode: code } : {}),
    };
  };

  /** Checks the newest OTP, tracks attempts and consumes it on success. */
  const verifyOtpRecord = async (
    identifier: string,
    channel: OtpChannelValue,
    purpose: OtpPurposeValue,
    code: string,
  ): Promise<OtpRecord> => {
    const record = await repository.findLatestOtp(identifier, purpose, channel);

    if (!record || record.consumedAt) {
      throw new AppError(
        400,
        'INVALID_OTP',
        'The verification code is not valid. Request a new code.',
      );
    }

    const currentTime = now();

    if (record.expiresAt.getTime() <= currentTime.getTime()) {
      throw new AppError(
        400,
        'OTP_EXPIRED',
        'The verification code has expired. Request a new code.',
      );
    }

    if (record.attempts >= otpMaxAttempts) {
      throw new AppError(
        429,
        'OTP_ATTEMPTS_EXCEEDED',
        'Too many incorrect attempts. Request a new code.',
      );
    }

    const expected = Buffer.from(record.codeHash, 'hex');
    const actual = Buffer.from(hashOtpCode(purpose, identifier, code), 'hex');
    const matches =
      expected.length === actual.length && timingSafeEqual(expected, actual);

    if (!matches) {
      const attempts = await repository.incrementOtpAttempts(record.id);

      if (attempts >= otpMaxAttempts) {
        throw new AppError(
          429,
          'OTP_ATTEMPTS_EXCEEDED',
          'Too many incorrect attempts. Request a new code.',
        );
      }

      throw new AppError(
        400,
        'INVALID_OTP',
        'The verification code is not valid. Request a new code.',
      );
    }

    const consumed = await repository.consumeOtp(record.id, currentTime);

    if (!consumed) {
      throw new AppError(
        400,
        'INVALID_OTP',
        'The verification code is not valid. Request a new code.',
      );
    }

    return record;
  };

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
        await bcrypt.compare(input.password, dummyPasswordHash);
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

    async requestOtp(input: OtpRequestInput, context: RequestContext): Promise<OtpRequestResult> {
      const identifier = normalizeOtpIdentifier(input.identifier, input.channel);
      const generic: OtpRequestResult = { requested: true, expiresInSeconds: otpTtlSeconds };
      const usesPhone =
        input.purpose === 'PHONE_VERIFICATION' ||
        (input.purpose === 'LOGIN' && input.channel === 'SMS');

      const account = usesPhone
        ? await repository.findUserByPhone(identifier)
        : await repository.findUserByEmail(identifier);

      if (!account || account.deletedAt) {
        return generic;
      }

      if (input.purpose === 'LOGIN' && account.status !== 'ACTIVE') {
        return generic;
      }

      if (
        input.purpose !== 'LOGIN' &&
        account.status !== 'ACTIVE' &&
        account.status !== 'PENDING_VERIFICATION'
      ) {
        return generic;
      }

      if (input.purpose === 'EMAIL_VERIFICATION' && account.email !== identifier) {
        return generic;
      }

      if (input.purpose === 'PHONE_VERIFICATION' && account.phone !== identifier) {
        return generic;
      }

      const result = await issueOtp({
        userId: account.id,
        identifier,
        channel: input.channel,
        purpose: input.purpose,
        context,
      });

      await recordAudit({
        userId: account.id,
        action: 'auth.otp_requested',
        entityType: 'user',
        entityId: account.id,
        newValues: { purpose: input.purpose, channel: input.channel },
        ...auditContext(context),
      });

      return result;
    },

    async verifyOtp(input: OtpVerifyInput, context: RequestContext): Promise<OtpVerifyResult> {
      const identifier = normalizeOtpIdentifier(input.identifier, input.channel);
      const record = await verifyOtpRecord(identifier, input.channel, input.purpose, input.code);
      const account = record.userId ? await repository.findUserById(record.userId) : null;

      if (!account || account.deletedAt) {
        throw new AppError(
          400,
          'INVALID_OTP',
          'The verification code is not valid. Request a new code.',
        );
      }

      const currentTime = now();

      if (input.purpose === 'EMAIL_VERIFICATION') {
        if (account.email !== identifier) {
          throw new AppError(
            400,
            'INVALID_OTP',
            'The verification code is not valid. Request a new code.',
          );
        }

        const updated = await repository.verifyEmail(account.id, currentTime);

        await recordAudit({
          userId: account.id,
          action: 'auth.email_verified',
          entityType: 'user',
          entityId: account.id,
          ...auditContext(context),
        });

        return { verified: true, purpose: input.purpose, user: toAuthUser(updated) };
      }

      if (input.purpose === 'PHONE_VERIFICATION') {
        if (account.phone !== identifier) {
          throw new AppError(
            400,
            'INVALID_OTP',
            'The verification code is not valid. Request a new code.',
          );
        }

        const updated = await repository.verifyPhone(account.id, currentTime);

        await recordAudit({
          userId: account.id,
          action: 'auth.phone_verified',
          entityType: 'user',
          entityId: account.id,
          ...auditContext(context),
        });

        return { verified: true, purpose: input.purpose, user: toAuthUser(updated) };
      }

      // LOGIN: exchange the one-time code for a full session.
      if (account.status !== 'ACTIVE') {
        throw new AppError(
          403,
          'ACCOUNT_INACTIVE',
          'This account is not active. Please contact support.',
        );
      }

      await repository.touchLastLogin(account.id, currentTime);
      account.lastLoginAt = currentTime;

      await recordAudit({
        userId: account.id,
        action: 'auth.login_otp',
        entityType: 'user',
        entityId: account.id,
        ...auditContext(context),
      });

      const session = await issueSession(account, context);

      return {
        verified: true,
        purpose: input.purpose,
        user: session.user,
        tokens: session.tokens,
      };
    },

    async forgotPassword(
      input: ForgotPasswordInput,
      context: RequestContext,
    ): Promise<OtpRequestResult> {
      const generic: OtpRequestResult = { requested: true, expiresInSeconds: otpTtlSeconds };
      const account = await repository.findUserByEmail(input.email);

      // Always return the same response so the endpoint cannot reveal registered emails.
      if (!account || account.deletedAt || account.status !== 'ACTIVE') {
        return generic;
      }

      const result = await issueOtp({
        userId: account.id,
        identifier: account.email,
        channel: 'EMAIL',
        purpose: 'PASSWORD_RESET',
        context,
      });

      await recordAudit({
        userId: account.id,
        action: 'auth.password_reset_requested',
        entityType: 'user',
        entityId: account.id,
        ...auditContext(context),
      });

      return result;
    },

    async resetPassword(
      input: ResetPasswordInput,
      context: RequestContext,
    ): Promise<PasswordResetResult> {
      const account = await repository.findUserByEmail(input.email);

      if (!account || account.deletedAt) {
        // Run the same OTP check so unknown emails fail with the same error.
        await verifyOtpRecord(input.email, 'EMAIL', 'PASSWORD_RESET', input.code);
        throw new AppError(
          400,
          'INVALID_OTP',
          'The verification code is not valid. Request a new code.',
        );
      }

      // Verify the code before checking account status. Suspended accounts get
      // no reset codes, so an arbitrary code returns INVALID_OTP and cannot
      // reveal that the account exists.
      await verifyOtpRecord(account.email, 'EMAIL', 'PASSWORD_RESET', input.code);

      if (account.status !== 'ACTIVE') {
        throw new AppError(
          403,
          'ACCOUNT_INACTIVE',
          'This account is not active. Please contact support.',
        );
      }

      const passwordHash = await bcrypt.hash(input.newPassword, bcryptRounds);
      const changedAt = now();

      await repository.updatePassword(account.id, passwordHash);
      // A password reset closes every active session.
      await repository.revokeAllUserTokens(account.id, changedAt);

      await recordAudit({
        userId: account.id,
        action: 'auth.password_reset',
        entityType: 'user',
        entityId: account.id,
        ...auditContext(context),
      });

      return { passwordReset: true };
    },

    async listRoles(): Promise<RoleSummary[]> {
      return repository.listRoles();
    },
  };
}
