import bcrypt from 'bcryptjs';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { createAuthService } from '../src/modules/auth/auth.service';
import type { AuthService, OtpDeliveryMessage } from '../src/modules/auth/auth.types';
import {
  createInMemoryAuthRepository,
  type InMemoryAuthRepository,
} from './helpers/inMemoryAuthRepository';

const ACCESS_SECRET = 'unit-test-access-secret-that-is-at-least-32-characters';
const REFRESH_SECRET = 'unit-test-refresh-secret-that-is-at-least-32-characters';
const PASSWORD = 'Str0ngPassw0rd!';
const NEW_PASSWORD = 'N3wStrongPassword';

interface HarnessOptions {
  exposeDevCodes?: boolean;
  otpMaxAttempts?: number;
}

interface Harness {
  app: ReturnType<typeof createApp>;
  repository: InMemoryAuthRepository;
  service: AuthService;
  clock: { now: Date };
  sentOtps: OtpDeliveryMessage[];
}

function buildHarness(options: HarnessOptions = {}): Harness {
  const repository = createInMemoryAuthRepository();
  const clock = { now: new Date('2026-06-01T10:00:00.000Z') };
  const sentOtps: OtpDeliveryMessage[] = [];
  const service = createAuthService({
    repository,
    accessSecret: ACCESS_SECRET,
    refreshSecret: REFRESH_SECRET,
    accessTtlSeconds: 900,
    refreshTtlDays: 30,
    bcryptRounds: 4,
    otpTtlSeconds: 600,
    otpMaxAttempts: options.otpMaxAttempts ?? 5,
    exposeDevCodes: options.exposeDevCodes ?? true,
    sendOtp: (message) => {
      sentOtps.push(message);
    },
    now: () => new Date(clock.now),
  });
  const app = createApp({ authService: service });

  return { app, repository, service, clock, sentOtps };
}

async function registerUser(
  app: ReturnType<typeof createApp>,
  overrides: Partial<{ email: string; phone: string; password: string }> = {},
) {
  return request(app)
    .post('/api/v1/auth/register')
    .send({
      name: 'Asha Rao',
      email: 'asha@example.com',
      phone: '98765 43210',
      password: PASSWORD,
      ...overrides,
    });
}

function forgotPassword(app: ReturnType<typeof createApp>, email = 'asha@example.com') {
  return request(app).post('/api/v1/auth/forgot-password').send({ email });
}

function requestOtp(
  app: ReturnType<typeof createApp>,
  body: { identifier: string; channel: 'EMAIL' | 'SMS'; purpose: string },
) {
  return request(app).post('/api/v1/auth/otp/request').send(body);
}

function verifyOtp(
  app: ReturnType<typeof createApp>,
  body: { identifier: string; channel: 'EMAIL' | 'SMS'; purpose: string; code: string },
) {
  return request(app).post('/api/v1/auth/otp/verify').send(body);
}

function wrongCodeFor(code: string): string {
  return code === '000000' ? '111111' : '000000';
}

describe('password recovery', () => {
  let harness: Harness;

  beforeEach(() => {
    harness = buildHarness();
  });

  it('creates a hashed reset code for an existing active account', async () => {
    await registerUser(harness.app);

    const response = await forgotPassword(harness.app, '  Asha@Example.com ');

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({ requested: true, expiresInSeconds: 600 });
    const devCode = response.body.data.devCode as string;
    expect(devCode).toMatch(/^\d{6}$/);

    const otp = harness.repository.otps.find((item) => item.purpose === 'PASSWORD_RESET');
    expect(otp).toMatchObject({
      identifier: 'asha@example.com',
      channel: 'EMAIL',
      purpose: 'PASSWORD_RESET',
      consumedAt: null,
      attempts: 0,
    });
    expect(otp!.codeHash).not.toBe(devCode);
    expect(otp!.codeHash).toMatch(/^[a-f0-9]{64}$/);
    expect(otp!.expiresAt.toISOString()).toBe('2026-06-01T10:10:00.000Z');

    expect(harness.sentOtps).toHaveLength(1);
    expect(harness.sentOtps[0]).toMatchObject({
      identifier: 'asha@example.com',
      channel: 'EMAIL',
      purpose: 'PASSWORD_RESET',
      code: devCode,
    });
    expect(harness.repository.auditLogs.map((log) => log.action)).toContain(
      'auth.password_reset_requested',
    );
  });

  it('returns the same generic response for an unknown email and stores nothing', async () => {
    const response = await forgotPassword(harness.app, 'nobody@example.com');

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({ requested: true, expiresInSeconds: 600 });
    expect(response.body.data.devCode).toBeUndefined();
    expect(harness.repository.otps).toHaveLength(0);
    expect(harness.sentOtps).toHaveLength(0);
  });

  it('does not send a reset code for a suspended account', async () => {
    const registered = await registerUser(harness.app);
    harness.repository.setUserStatus(registered.body.data.user.id, 'SUSPENDED');

    const response = await forgotPassword(harness.app);

    expect(response.status).toBe(200);
    expect(response.body.data.devCode).toBeUndefined();
    expect(harness.repository.otps).toHaveLength(0);
  });

  it('returns INVALID_OTP for a suspended account with an arbitrary code', async () => {
    const registered = await registerUser(harness.app);
    harness.repository.setUserStatus(registered.body.data.user.id, 'SUSPENDED');

    const response = await request(harness.app)
      .post('/api/v1/auth/reset-password')
      .send({ email: 'asha@example.com', code: '123456', newPassword: NEW_PASSWORD });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('INVALID_OTP');
    expect(response.body.success).toBe(false);
  });

  it('hides devCode when exposeDevCodes is off but still delivers the code to the adapter', async () => {
    const hidden = buildHarness({ exposeDevCodes: false });
    await registerUser(hidden.app);

    const requested = await forgotPassword(hidden.app);
    expect(requested.status).toBe(200);
    expect(requested.body.data.devCode).toBeUndefined();
    expect(hidden.sentOtps).toHaveLength(1);
    const code = hidden.sentOtps[0]!.code;

    const reset = await request(hidden.app)
      .post('/api/v1/auth/reset-password')
      .send({ email: 'asha@example.com', code, newPassword: NEW_PASSWORD });
    expect(reset.status).toBe(200);
    expect(reset.body.data).toEqual({ passwordReset: true });
  });

  it('resets the password, revokes sessions and rejects the used code', async () => {
    const registered = await registerUser(harness.app);
    const oldRefreshToken = registered.body.data.tokens.refreshToken as string;
    const requested = await forgotPassword(harness.app);
    const code = requested.body.data.devCode as string;

    const reset = await request(harness.app)
      .post('/api/v1/auth/reset-password')
      .send({ email: 'ASHA@example.com', code, newPassword: NEW_PASSWORD });

    expect(reset.status).toBe(200);
    expect(reset.body.data).toEqual({ passwordReset: true });
    expect(harness.repository.auditLogs.map((log) => log.action)).toContain('auth.password_reset');

    // All refresh tokens are revoked by the reset.
    expect(harness.repository.refreshTokens.every((token) => token.revokedAt !== null)).toBe(true);
    const refreshAfterReset = await request(harness.app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: oldRefreshToken });
    expect(refreshAfterReset.status).toBe(401);

    // The old password stops working and the new password works.
    const oldLogin = await request(harness.app)
      .post('/api/v1/auth/login')
      .send({ email: 'asha@example.com', password: PASSWORD });
    expect(oldLogin.status).toBe(401);

    const newLogin = await request(harness.app)
      .post('/api/v1/auth/login')
      .send({ email: 'asha@example.com', password: NEW_PASSWORD });
    expect(newLogin.status).toBe(200);

    // The reset code is single use.
    const reused = await request(harness.app)
      .post('/api/v1/auth/reset-password')
      .send({ email: 'asha@example.com', code, newPassword: 'An0therPassword' });
    expect(reused.status).toBe(400);
    expect(reused.body.error.code).toBe('INVALID_OTP');
  });

  it('counts wrong reset codes and locks the code after the attempt limit', async () => {
    await registerUser(harness.app);
    const requested = await forgotPassword(harness.app);
    const code = requested.body.data.devCode as string;
    const wrongCode = wrongCodeFor(code);

    for (let attempt = 1; attempt < 5; attempt += 1) {
      const response = await request(harness.app)
        .post('/api/v1/auth/reset-password')
        .send({ email: 'asha@example.com', code: wrongCode, newPassword: NEW_PASSWORD });
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('INVALID_OTP');
    }

    const lastWrong = await request(harness.app)
      .post('/api/v1/auth/reset-password')
      .send({ email: 'asha@example.com', code: wrongCode, newPassword: NEW_PASSWORD });
    expect(lastWrong.status).toBe(429);
    expect(lastWrong.body.error.code).toBe('OTP_ATTEMPTS_EXCEEDED');
    expect(harness.repository.otps[0]!.attempts).toBe(5);

    // The correct code is locked too until a new one is requested.
    const correctAfterLock = await request(harness.app)
      .post('/api/v1/auth/reset-password')
      .send({ email: 'asha@example.com', code, newPassword: NEW_PASSWORD });
    expect(correctAfterLock.status).toBe(429);
    expect(correctAfterLock.body.error.code).toBe('OTP_ATTEMPTS_EXCEEDED');
  });

  it('rejects an expired reset code', async () => {
    await registerUser(harness.app);
    const requested = await forgotPassword(harness.app);
    const code = requested.body.data.devCode as string;

    harness.clock.now = new Date('2026-06-01T10:11:00.000Z');

    const response = await request(harness.app)
      .post('/api/v1/auth/reset-password')
      .send({ email: 'asha@example.com', code, newPassword: NEW_PASSWORD });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('OTP_EXPIRED');
  });

  it('invalidates the previous reset code when a new one is requested', async () => {
    await registerUser(harness.app);
    const first = await forgotPassword(harness.app);
    let firstCode = first.body.data.devCode as string;
    let second = await forgotPassword(harness.app);
    let secondCode = second.body.data.devCode as string;

    // Avoid an accidental random collision in the test.
    while (secondCode === firstCode) {
      second = await forgotPassword(harness.app);
      secondCode = second.body.data.devCode as string;
      firstCode = harness.sentOtps[harness.sentOtps.length - 2]!.code;
    }

    const oldCode = harness.sentOtps[harness.sentOtps.length - 2]!.code;
    expect(oldCode).not.toBe(secondCode);

    const withOldCode = await request(harness.app)
      .post('/api/v1/auth/reset-password')
      .send({ email: 'asha@example.com', code: oldCode, newPassword: NEW_PASSWORD });
    expect(withOldCode.status).toBe(400);
    expect(withOldCode.body.error.code).toBe('INVALID_OTP');

    const withNewCode = await request(harness.app)
      .post('/api/v1/auth/reset-password')
      .send({ email: 'asha@example.com', code: secondCode, newPassword: NEW_PASSWORD });
    expect(withNewCode.status).toBe(200);
  });

  it('validates forgot and reset input', async () => {
    const badEmail = await forgotPassword(harness.app, 'not-an-email');
    expect(badEmail.status).toBe(422);
    expect(badEmail.body.error.code).toBe('VALIDATION_ERROR');

    const weakPassword = await request(harness.app)
      .post('/api/v1/auth/reset-password')
      .send({ email: 'asha@example.com', code: '123456', newPassword: 'weak' });
    expect(weakPassword.status).toBe(422);
    expect(weakPassword.body.error.code).toBe('VALIDATION_ERROR');

    const badCode = await request(harness.app)
      .post('/api/v1/auth/reset-password')
      .send({ email: 'asha@example.com', code: '12ab', newPassword: NEW_PASSWORD });
    expect(badCode.status).toBe(422);
  });

  it('returns INVALID_OTP for an unknown email reset attempt', async () => {
    const response = await request(harness.app)
      .post('/api/v1/auth/reset-password')
      .send({ email: 'nobody@example.com', code: '123456', newPassword: NEW_PASSWORD });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('INVALID_OTP');
  });
});

describe('OTP verification', () => {
  let harness: Harness;

  beforeEach(() => {
    harness = buildHarness();
  });

  it('verifies an email address and consumes the code', async () => {
    const registered = await registerUser(harness.app);
    expect(registered.body.data.user.emailVerifiedAt).toBeNull();

    const requested = await requestOtp(harness.app, {
      identifier: ' Asha@Example.com ',
      channel: 'EMAIL',
      purpose: 'EMAIL_VERIFICATION',
    });
    expect(requested.status).toBe(200);
    const code = requested.body.data.devCode as string;
    expect(code).toMatch(/^\d{6}$/);
    expect(harness.repository.otps[0]).toMatchObject({
      identifier: 'asha@example.com',
      channel: 'EMAIL',
      purpose: 'EMAIL_VERIFICATION',
      userId: registered.body.data.user.id,
    });

    const verified = await verifyOtp(harness.app, {
      identifier: 'asha@example.com',
      channel: 'EMAIL',
      purpose: 'EMAIL_VERIFICATION',
      code,
    });

    expect(verified.status).toBe(200);
    expect(verified.body.data).toMatchObject({
      verified: true,
      purpose: 'EMAIL_VERIFICATION',
      user: {
        email: 'asha@example.com',
        emailVerifiedAt: '2026-06-01T10:00:00.000Z',
      },
    });
    expect(verified.body.data.tokens).toBeUndefined();
    expect(harness.repository.auditLogs.map((log) => log.action)).toContain('auth.email_verified');

    const reused = await verifyOtp(harness.app, {
      identifier: 'asha@example.com',
      channel: 'EMAIL',
      purpose: 'EMAIL_VERIFICATION',
      code,
    });
    expect(reused.status).toBe(400);
    expect(reused.body.error.code).toBe('INVALID_OTP');
  });

  it('activates a PENDING_VERIFICATION account after email verification', async () => {
    const passwordHash = await bcrypt.hash(PASSWORD, 4);
    const pending = harness.repository.addUser({
      name: 'Pending User',
      email: 'pending@example.com',
      passwordHash,
      status: 'PENDING_VERIFICATION',
    });

    const requested = await requestOtp(harness.app, {
      identifier: 'pending@example.com',
      channel: 'EMAIL',
      purpose: 'EMAIL_VERIFICATION',
    });
    const code = requested.body.data.devCode as string;

    const verified = await verifyOtp(harness.app, {
      identifier: 'pending@example.com',
      channel: 'EMAIL',
      purpose: 'EMAIL_VERIFICATION',
      code,
    });

    expect(verified.status).toBe(200);
    expect(verified.body.data.user).toMatchObject({
      status: 'ACTIVE',
      emailVerifiedAt: '2026-06-01T10:00:00.000Z',
    });
    expect(harness.repository.users.find((user) => user.id === pending.id)!.status).toBe('ACTIVE');
  });

  it('verifies a phone number using the SMS channel', async () => {
    await registerUser(harness.app);

    const requested = await requestOtp(harness.app, {
      identifier: '98765 43210',
      channel: 'SMS',
      purpose: 'PHONE_VERIFICATION',
    });
    expect(requested.status).toBe(200);
    const code = requested.body.data.devCode as string;
    expect(harness.repository.otps[0]).toMatchObject({
      identifier: '+919876543210',
      channel: 'SMS',
      purpose: 'PHONE_VERIFICATION',
    });

    const verified = await verifyOtp(harness.app, {
      identifier: '9876543210',
      channel: 'SMS',
      purpose: 'PHONE_VERIFICATION',
      code,
    });

    expect(verified.status).toBe(200);
    expect(verified.body.data).toMatchObject({
      verified: true,
      purpose: 'PHONE_VERIFICATION',
      user: {
        phone: '+919876543210',
        phoneVerifiedAt: '2026-06-01T10:00:00.000Z',
      },
    });
    expect(harness.repository.auditLogs.map((log) => log.action)).toContain('auth.phone_verified');
  });

  it('logs in with an email OTP and returns a full session', async () => {
    await registerUser(harness.app);

    const requested = await requestOtp(harness.app, {
      identifier: 'asha@example.com',
      channel: 'EMAIL',
      purpose: 'LOGIN',
    });
    expect(requested.status).toBe(200);
    const code = requested.body.data.devCode as string;

    const verified = await verifyOtp(harness.app, {
      identifier: 'asha@example.com',
      channel: 'EMAIL',
      purpose: 'LOGIN',
      code,
    });

    expect(verified.status).toBe(200);
    expect(verified.body.data).toMatchObject({
      verified: true,
      purpose: 'LOGIN',
      user: {
        email: 'asha@example.com',
        lastLoginAt: '2026-06-01T10:00:00.000Z',
      },
      tokens: { tokenType: 'Bearer', accessTokenExpiresIn: 900 },
    });
    expect(typeof verified.body.data.tokens.accessToken).toBe('string');
    expect(typeof verified.body.data.tokens.refreshToken).toBe('string');
    expect(harness.repository.auditLogs.map((log) => log.action)).toContain('auth.login_otp');

    const me = await request(harness.app)
      .get('/api/v1/auth/me')
      .set({ Authorization: `Bearer ${verified.body.data.tokens.accessToken}` });
    expect(me.status).toBe(200);
    expect(me.body.data.email).toBe('asha@example.com');

    // The OTP can only be used once.
    const reused = await verifyOtp(harness.app, {
      identifier: 'asha@example.com',
      channel: 'EMAIL',
      purpose: 'LOGIN',
      code,
    });
    expect(reused.status).toBe(400);
    expect(reused.body.error.code).toBe('INVALID_OTP');
  });

  it('logs in with an SMS OTP', async () => {
    await registerUser(harness.app);

    const requested = await requestOtp(harness.app, {
      identifier: '9876543210',
      channel: 'SMS',
      purpose: 'LOGIN',
    });
    expect(requested.status).toBe(200);
    const code = requested.body.data.devCode as string;

    const verified = await verifyOtp(harness.app, {
      identifier: '9876543210',
      channel: 'SMS',
      purpose: 'LOGIN',
      code,
    });

    expect(verified.status).toBe(200);
    expect(verified.body.data.user.phone).toBe('+919876543210');
    expect(typeof verified.body.data.tokens.refreshToken).toBe('string');
  });

  it('returns a generic response for unknown identifiers and stores no OTP', async () => {
    const emailRequest = await requestOtp(harness.app, {
      identifier: 'nobody@example.com',
      channel: 'EMAIL',
      purpose: 'EMAIL_VERIFICATION',
    });
    const loginRequest = await requestOtp(harness.app, {
      identifier: 'nobody@example.com',
      channel: 'EMAIL',
      purpose: 'LOGIN',
    });
    const phoneRequest = await requestOtp(harness.app, {
      identifier: '9000000000',
      channel: 'SMS',
      purpose: 'PHONE_VERIFICATION',
    });

    for (const response of [emailRequest, loginRequest, phoneRequest]) {
      expect(response.status).toBe(200);
      expect(response.body.data).toEqual({ requested: true, expiresInSeconds: 600 });
      expect(response.body.data.devCode).toBeUndefined();
    }

    expect(harness.repository.otps).toHaveLength(0);
    expect(harness.sentOtps).toHaveLength(0);
  });

  it('does not issue login or verification codes for a suspended account', async () => {
    const registered = await registerUser(harness.app);
    harness.repository.setUserStatus(registered.body.data.user.id, 'SUSPENDED');

    const loginRequest = await requestOtp(harness.app, {
      identifier: 'asha@example.com',
      channel: 'EMAIL',
      purpose: 'LOGIN',
    });
    const phoneRequest = await requestOtp(harness.app, {
      identifier: '9876543210',
      channel: 'SMS',
      purpose: 'PHONE_VERIFICATION',
    });

    for (const response of [loginRequest, phoneRequest]) {
      expect(response.status).toBe(200);
      expect(response.body.data.devCode).toBeUndefined();
    }

    expect(harness.repository.otps).toHaveLength(0);
  });

  it('rejects an expired OTP', async () => {
    await registerUser(harness.app);
    const requested = await requestOtp(harness.app, {
      identifier: 'asha@example.com',
      channel: 'EMAIL',
      purpose: 'EMAIL_VERIFICATION',
    });
    const code = requested.body.data.devCode as string;

    harness.clock.now = new Date('2026-06-01T10:11:00.000Z');

    const response = await verifyOtp(harness.app, {
      identifier: 'asha@example.com',
      channel: 'EMAIL',
      purpose: 'EMAIL_VERIFICATION',
      code,
    });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('OTP_EXPIRED');
  });

  it('counts wrong OTP attempts and locks the code after the limit', async () => {
    await registerUser(harness.app);
    const requested = await requestOtp(harness.app, {
      identifier: 'asha@example.com',
      channel: 'EMAIL',
      purpose: 'EMAIL_VERIFICATION',
    });
    const code = requested.body.data.devCode as string;
    const wrongCode = wrongCodeFor(code);

    for (let attempt = 1; attempt < 5; attempt += 1) {
      const response = await verifyOtp(harness.app, {
        identifier: 'asha@example.com',
        channel: 'EMAIL',
        purpose: 'EMAIL_VERIFICATION',
        code: wrongCode,
      });
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('INVALID_OTP');
    }

    const lastWrong = await verifyOtp(harness.app, {
      identifier: 'asha@example.com',
      channel: 'EMAIL',
      purpose: 'EMAIL_VERIFICATION',
      code: wrongCode,
    });
    expect(lastWrong.status).toBe(429);
    expect(lastWrong.body.error.code).toBe('OTP_ATTEMPTS_EXCEEDED');

    const correctAfterLock = await verifyOtp(harness.app, {
      identifier: 'asha@example.com',
      channel: 'EMAIL',
      purpose: 'EMAIL_VERIFICATION',
      code,
    });
    expect(correctAfterLock.status).toBe(429);
    expect(correctAfterLock.body.error.code).toBe('OTP_ATTEMPTS_EXCEEDED');
  });

  it('invalidates the earlier code when a new OTP is requested', async () => {
    await registerUser(harness.app);

    const first = await requestOtp(harness.app, {
      identifier: 'asha@example.com',
      channel: 'EMAIL',
      purpose: 'EMAIL_VERIFICATION',
    });
    const firstCode = first.body.data.devCode as string;

    let second = await requestOtp(harness.app, {
      identifier: 'asha@example.com',
      channel: 'EMAIL',
      purpose: 'EMAIL_VERIFICATION',
    });
    let secondCode = second.body.data.devCode as string;
    while (secondCode === firstCode) {
      second = await requestOtp(harness.app, {
        identifier: 'asha@example.com',
        channel: 'EMAIL',
        purpose: 'EMAIL_VERIFICATION',
      });
      secondCode = second.body.data.devCode as string;
    }

    const withOldCode = await verifyOtp(harness.app, {
      identifier: 'asha@example.com',
      channel: 'EMAIL',
      purpose: 'EMAIL_VERIFICATION',
      code: firstCode,
    });
    expect(withOldCode.status).toBe(400);
    expect(withOldCode.body.error.code).toBe('INVALID_OTP');

    const withNewCode = await verifyOtp(harness.app, {
      identifier: 'asha@example.com',
      channel: 'EMAIL',
      purpose: 'EMAIL_VERIFICATION',
      code: secondCode,
    });
    expect(withNewCode.status).toBe(200);
  });

  it('validates OTP request and verify input', async () => {
    const channelMismatch = await requestOtp(harness.app, {
      identifier: 'asha@example.com',
      channel: 'SMS',
      purpose: 'EMAIL_VERIFICATION',
    });
    expect(channelMismatch.status).toBe(422);
    expect(channelMismatch.body.error.code).toBe('VALIDATION_ERROR');

    const badEmail = await requestOtp(harness.app, {
      identifier: 'not-an-email',
      channel: 'EMAIL',
      purpose: 'LOGIN',
    });
    expect(badEmail.status).toBe(422);

    const badPhone = await requestOtp(harness.app, {
      identifier: '12345',
      channel: 'SMS',
      purpose: 'LOGIN',
    });
    expect(badPhone.status).toBe(422);

    const resetViaOtpRoute = await request(harness.app)
      .post('/api/v1/auth/otp/request')
      .send({
        identifier: 'asha@example.com',
        channel: 'EMAIL',
        purpose: 'PASSWORD_RESET',
      });
    expect(resetViaOtpRoute.status).toBe(422);

    const missingCode = await verifyOtp(harness.app, {
      identifier: 'asha@example.com',
      channel: 'EMAIL',
      purpose: 'EMAIL_VERIFICATION',
      code: '',
    });
    expect(missingCode.status).toBe(422);
  });
});
