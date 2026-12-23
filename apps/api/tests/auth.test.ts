import bcrypt from 'bcryptjs';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { createAuthService } from '../src/modules/auth/auth.service';
import type { AuthService } from '../src/modules/auth/auth.types';
import {
  createInMemoryAuthRepository,
  type InMemoryAuthRepository,
} from './helpers/inMemoryAuthRepository';

const ACCESS_SECRET = 'unit-test-access-secret-that-is-at-least-32-characters';
const REFRESH_SECRET = 'unit-test-refresh-secret-that-is-at-least-32-characters';
const PASSWORD = 'Str0ngPassw0rd!';

interface TestHarness {
  app: ReturnType<typeof createApp>;
  repository: InMemoryAuthRepository;
  service: AuthService;
  clock: { now: Date };
}

function buildHarness(): TestHarness {
  const repository = createInMemoryAuthRepository();
  const clock = { now: new Date('2026-06-01T10:00:00.000Z') };
  const service = createAuthService({
    repository,
    accessSecret: ACCESS_SECRET,
    refreshSecret: REFRESH_SECRET,
    accessTtlSeconds: 900,
    refreshTtlDays: 30,
    bcryptRounds: 4,
    now: () => new Date(clock.now),
  });
  const app = createApp({ authService: service });

  return { app, repository, service, clock };
}

async function registerUser(
  app: ReturnType<typeof createApp>,
  overrides: Partial<{ name: string; email: string; phone: string; password: string }> = {},
) {
  return request(app)
    .post('/api/v1/auth/register')
    .send({
      name: 'Asha Rao',
      email: 'asha@example.com',
      password: PASSWORD,
      ...overrides,
    });
}

function bearer(token: string): Record<string, string> {
  return { Authorization: `Bearer ${token}` };
}

describe('authentication: register and login', () => {
  let harness: TestHarness;

  beforeEach(() => {
    harness = buildHarness();
  });

  it('registers a user, returns a session and hides secrets', async () => {
    const response = await registerUser(harness.app, { email: '  Asha@Example.com ', phone: '98765 43210' });

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.data.user).toMatchObject({
      name: 'Asha Rao',
      email: 'asha@example.com',
      phone: '+919876543210',
      status: 'ACTIVE',
      roles: [{ slug: 'user', name: 'User' }],
    });
    expect(response.body.data.user.permissions).toEqual(
      expect.arrayContaining(['profile.read', 'profile.update', 'enquiries.create']),
    );
    expect(response.body.data.tokens).toMatchObject({
      tokenType: 'Bearer',
      accessTokenExpiresIn: 900,
      refreshTokenExpiresAt: '2026-07-01T10:00:00.000Z',
    });
    expect(typeof response.body.data.tokens.accessToken).toBe('string');
    expect(typeof response.body.data.tokens.refreshToken).toBe('string');

    // Secrets must never be serialised.
    const body = JSON.stringify(response.body);
    expect(body).not.toContain('passwordHash');
    expect(body).not.toContain(PASSWORD);

    // The refresh token is stored only as a hash, in its own family.
    expect(harness.repository.refreshTokens).toHaveLength(1);
    const stored = harness.repository.refreshTokens[0]!;
    expect(stored.tokenHash).not.toBe(response.body.data.tokens.refreshToken);
    expect(stored.tokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(harness.repository.auditLogs.map((log) => log.action)).toContain('auth.register');

    // The password hash is bcrypt and is not the plain password.
    const account = harness.repository.users[0]!;
    expect(account.passwordHash).not.toBe(PASSWORD);
    expect(await bcrypt.compare(PASSWORD, account.passwordHash)).toBe(true);
  });

  it('rejects a duplicate email with 409 EMAIL_IN_USE', async () => {
    await registerUser(harness.app);
    const response = await registerUser(harness.app, { email: 'ASHA@example.com' });

    expect(response.status).toBe(409);
    expect(response.body).toMatchObject({
      success: false,
      error: { code: 'EMAIL_IN_USE' },
    });
  });

  it('returns 409 PHONE_IN_USE for a duplicate phone number', async () => {
    await registerUser(harness.app, { phone: '9876543210' });
    const response = await registerUser(harness.app, {
      email: 'other@example.com',
      phone: '+919876543210',
    });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('PHONE_IN_USE');
  });

  it('returns 422 VALIDATION_ERROR with field details for bad input', async () => {
    const response = await request(harness.app).post('/api/v1/auth/register').send({
      name: 'A',
      email: 'not-an-email',
      password: 'weak',
    });

    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    const paths = response.body.error.details.map((item: { path: string }) => item.path);
    expect(paths).toEqual(expect.arrayContaining(['name', 'email', 'password']));
    expect(harness.repository.users).toHaveLength(0);
  });

  it('logs in an existing user and updates lastLoginAt', async () => {
    const registered = await registerUser(harness.app);

    const response = await request(harness.app)
      .post('/api/v1/auth/login')
      .send({ email: 'ASHA@example.com', password: PASSWORD });

    expect(response.status).toBe(200);
    expect(response.body.data.user.id).toBe(registered.body.data.user.id);
    expect(response.body.data.user.lastLoginAt).toBe('2026-06-01T10:00:00.000Z');
    expect(response.body.data.tokens.refreshToken).not.toBe(
      registered.body.data.tokens.refreshToken,
    );
    expect(harness.repository.refreshTokens).toHaveLength(2);
    expect(harness.repository.auditLogs.map((log) => log.action)).toContain('auth.login');
  });

  it('returns the same 401 for a wrong password and an unknown email', async () => {
    await registerUser(harness.app);

    const wrongPassword = await request(harness.app)
      .post('/api/v1/auth/login')
      .send({ email: 'asha@example.com', password: 'Wr0ngPassword' });
    const unknownEmail = await request(harness.app)
      .post('/api/v1/auth/login')
      .send({ email: 'nobody@example.com', password: PASSWORD });

    for (const response of [wrongPassword, unknownEmail]) {
      expect(response.status).toBe(401);
      expect(response.body).toMatchObject({
        success: false,
        error: { code: 'INVALID_CREDENTIALS', message: 'Email or password is incorrect.' },
      });
    }
  });

  it('blocks a suspended account at login', async () => {
    const registered = await registerUser(harness.app);
    harness.repository.setUserStatus(registered.body.data.user.id, 'SUSPENDED');

    const response = await request(harness.app)
      .post('/api/v1/auth/login')
      .send({ email: 'asha@example.com', password: PASSWORD });

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('ACCOUNT_INACTIVE');
  });
});

describe('authentication: refresh rotation, logout and sessions', () => {
  let harness: TestHarness;

  beforeEach(() => {
    harness = buildHarness();
  });

  it('rotates the refresh token and rejects reuse of the old token', async () => {
    const registered = await registerUser(harness.app);
    const firstRefresh = registered.body.data.tokens.refreshToken as string;

    const refreshed = await request(harness.app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: firstRefresh });

    expect(refreshed.status).toBe(200);
    expect(refreshed.body.data.tokens.refreshToken).not.toBe(firstRefresh);
    expect(refreshed.body.data.user.email).toBe('asha@example.com');
    expect(harness.repository.refreshTokens).toHaveLength(2);

    // Stored tokens share a family; the old one is revoked and points to the new one.
    const [oldToken, newToken] = harness.repository.refreshTokens;
    expect(oldToken!.revokedAt).not.toBeNull();
    expect(oldToken!.replacedById).toBe(newToken!.id);
    expect(oldToken!.familyId).toBe(newToken!.familyId);
    expect(newToken!.revokedAt).toBeNull();

    // Reusing the old token fails and closes the whole family.
    const reused = await request(harness.app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: firstRefresh });

    expect(reused.status).toBe(401);
    expect(reused.body.error.code).toBe('REFRESH_TOKEN_REUSED');
    expect(harness.repository.refreshTokens.every((token) => token.revokedAt !== null)).toBe(true);
    expect(harness.repository.auditLogs.map((log) => log.action)).toContain(
      'auth.refresh_token_reused',
    );

    // The newest token is now revoked too and cannot start a new session.
    const afterReuse = await request(harness.app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: refreshed.body.data.tokens.refreshToken });

    expect(afterReuse.status).toBe(401);
    expect(afterReuse.body.error.code).toBe('REFRESH_TOKEN_REUSED');
  });

  it('rejects an unknown refresh token and a malformed request', async () => {
    const unknown = await request(harness.app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: 'this-token-does-not-exist-in-the-database' });

    expect(unknown.status).toBe(401);
    expect(unknown.body.error.code).toBe('INVALID_REFRESH_TOKEN');

    const malformed = await request(harness.app).post('/api/v1/auth/refresh').send({});
    expect(malformed.status).toBe(422);
    expect(malformed.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects an expired refresh token', async () => {
    const registered = await registerUser(harness.app);

    harness.clock.now = new Date('2026-08-01T10:00:00.000Z');

    const response = await request(harness.app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: registered.body.data.tokens.refreshToken });

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('REFRESH_TOKEN_EXPIRED');
  });

  it('closes the session family on logout and stays idempotent', async () => {
    const registered = await registerUser(harness.app);
    const refreshToken = registered.body.data.tokens.refreshToken as string;

    const rotated = await request(harness.app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken });
    const activeToken = rotated.body.data.tokens.refreshToken as string;

    const logout = await request(harness.app).post('/api/v1/auth/logout').send({ refreshToken: activeToken });
    expect(logout.status).toBe(200);
    expect(logout.body.data).toEqual({ loggedOut: true });

    const refreshAfterLogout = await request(harness.app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: activeToken });
    expect(refreshAfterLogout.status).toBe(401);

    const secondLogout = await request(harness.app)
      .post('/api/v1/auth/logout')
      .send({ refreshToken: activeToken });
    expect(secondLogout.status).toBe(200);
    expect(secondLogout.body.data).toEqual({ loggedOut: true });

    const logoutWithoutBody = await request(harness.app).post('/api/v1/auth/logout');
    expect(logoutWithoutBody.status).toBe(200);
  });

  it('accepts an access token on GET /auth/me and rejects missing or invalid tokens', async () => {
    const registered = await registerUser(harness.app);
    const accessToken = registered.body.data.tokens.accessToken as string;

    const me = await request(harness.app).get('/api/v1/auth/me').set(bearer(accessToken));
    expect(me.status).toBe(200);
    expect(me.body.data).toMatchObject({
      email: 'asha@example.com',
      roles: [{ slug: 'user', name: 'User' }],
    });

    const missing = await request(harness.app).get('/api/v1/auth/me');
    expect(missing.status).toBe(401);
    expect(missing.body.error.code).toBe('UNAUTHORIZED');

    const invalid = await request(harness.app)
      .get('/api/v1/auth/me')
      .set(bearer('not.a.valid.jwt'));
    expect(invalid.status).toBe(401);
    expect(invalid.body.error.code).toBe('INVALID_TOKEN');

    const wrongScheme = await request(harness.app)
      .get('/api/v1/auth/me')
      .set({ Authorization: `Basic ${accessToken}` });
    expect(wrongScheme.status).toBe(401);
    expect(wrongScheme.body.error.code).toBe('UNAUTHORIZED');
  });

  it('returns 401 TOKEN_EXPIRED when the access token lifetime has passed', async () => {
    const repository = createInMemoryAuthRepository();
    const service = createAuthService({
      repository,
      accessSecret: ACCESS_SECRET,
      refreshSecret: REFRESH_SECRET,
      accessTtlSeconds: 60,
      refreshTtlDays: 30,
      bcryptRounds: 4,
    });
    const app = createApp({ authService: service });
    const registered = await registerUser(app);
    const accessToken = registered.body.data.tokens.accessToken as string;

    // Sign a token that expired in the past using the same secret and claims.
    const jwt = await import('jsonwebtoken');
    const expiredToken = jwt.default.sign(
      { sub: registered.body.data.user.id, roles: ['user'], type: 'access' },
      ACCESS_SECRET,
      {
        algorithm: 'HS256',
        expiresIn: -10,
        issuer: 'landsadda-api',
        audience: 'landsadda-web',
      },
    );

    const response = await request(app).get('/api/v1/auth/me').set(bearer(expiredToken));
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('TOKEN_EXPIRED');
    expect(accessToken).toBeTypeOf('string');
  });

  it('stops accepting access tokens after the account is suspended', async () => {
    const registered = await registerUser(harness.app);
    const accessToken = registered.body.data.tokens.accessToken as string;
    harness.repository.setUserStatus(registered.body.data.user.id, 'SUSPENDED');

    const response = await request(harness.app).get('/api/v1/auth/me').set(bearer(accessToken));

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
  });
});

describe('users: profile, password and roles', () => {
  let harness: TestHarness;

  beforeEach(() => {
    harness = buildHarness();
  });

  it('reads and updates the current profile', async () => {
    const registered = await registerUser(harness.app);
    const accessToken = registered.body.data.tokens.accessToken as string;

    const me = await request(harness.app).get('/api/v1/users/me').set(bearer(accessToken));
    expect(me.status).toBe(200);
    expect(me.body.data.email).toBe('asha@example.com');

    const updated = await request(harness.app)
      .patch('/api/v1/users/me')
      .set(bearer(accessToken))
      .send({
        name: 'Asha K Rao',
        bio: 'Looking for open plots near Shadnagar.',
        phone: '91234 56789',
        avatarUrl: 'https://res.cloudinary.com/landsadda/avatar.jpg',
      });

    expect(updated.status).toBe(200);
    expect(updated.body.data).toMatchObject({
      name: 'Asha K Rao',
      bio: 'Looking for open plots near Shadnagar.',
      phone: '+919123456789',
      avatarUrl: 'https://res.cloudinary.com/landsadda/avatar.jpg',
    });
    expect(JSON.stringify(updated.body)).not.toContain('passwordHash');
    expect(harness.repository.auditLogs.map((log) => log.action)).toContain('user.profile_updated');

    // Clearing a nullable field with null works.
    const cleared = await request(harness.app)
      .patch('/api/v1/users/me')
      .set(bearer(accessToken))
      .send({ bio: null, phone: null });
    expect(cleared.status).toBe(200);
    expect(cleared.body.data.bio).toBeNull();
    expect(cleared.body.data.phone).toBeNull();
  });

  it('validates profile input and requires authentication', async () => {
    const registered = await registerUser(harness.app);
    const accessToken = registered.body.data.tokens.accessToken as string;

    const empty = await request(harness.app).patch('/api/v1/users/me').set(bearer(accessToken)).send({});
    expect(empty.status).toBe(422);
    expect(empty.body.error.code).toBe('VALIDATION_ERROR');

    const badUrl = await request(harness.app)
      .patch('/api/v1/users/me')
      .set(bearer(accessToken))
      .send({ avatarUrl: 'not-a-url' });
    expect(badUrl.status).toBe(422);

    const anonymous = await request(harness.app).patch('/api/v1/users/me').send({ name: 'No Auth' });
    expect(anonymous.status).toBe(401);
    expect(anonymous.body.error.code).toBe('UNAUTHORIZED');
  });

  it('rejects agent profile fields for a normal user', async () => {
    const registered = await registerUser(harness.app);
    const accessToken = registered.body.data.tokens.accessToken as string;

    const forbidden = await request(harness.app)
      .patch('/api/v1/users/me')
      .set(bearer(accessToken))
      .send({ agencyName: 'Rao Estates' });
    expect(forbidden.status).toBe(403);
    expect(forbidden.body.error.code).toBe('AGENT_PROFILE_FORBIDDEN');

    // An agent can save the same fields.
    const agentHash = await bcrypt.hash(PASSWORD, 4);
    const agent = harness.repository.addUser({
      name: 'Ravi Agent',
      email: 'ravi@example.com',
      passwordHash: agentHash,
      roleSlugs: ['agent'],
    });
    const login = await request(harness.app)
      .post('/api/v1/auth/login')
      .send({ email: agent.email, password: PASSWORD });
    const agentToken = login.body.data.tokens.accessToken as string;

    const allowed = await request(harness.app)
      .patch('/api/v1/users/me')
      .set(bearer(agentToken))
      .send({ agencyName: 'Rao Estates', agentSpecialties: ['Open Plots', 'Villas'] });
    expect(allowed.status).toBe(200);
    expect(allowed.body.data).toMatchObject({
      agencyName: 'Rao Estates',
      agentSpecialties: ['Open Plots', 'Villas'],
    });
  });

  it('changes the password, closes sessions and accepts only the new password', async () => {
    const registered = await registerUser(harness.app);
    const accessToken = registered.body.data.tokens.accessToken as string;
    const refreshToken = registered.body.data.tokens.refreshToken as string;

    const wrongCurrent = await request(harness.app)
      .put('/api/v1/users/me/password')
      .set(bearer(accessToken))
      .send({ currentPassword: 'Wr0ngCurrent1', newPassword: 'N3wStrongPassword' });
    expect(wrongCurrent.status).toBe(401);
    expect(wrongCurrent.body.error.code).toBe('INVALID_CURRENT_PASSWORD');

    const samePassword = await request(harness.app)
      .put('/api/v1/users/me/password')
      .set(bearer(accessToken))
      .send({ currentPassword: PASSWORD, newPassword: PASSWORD });
    expect(samePassword.status).toBe(422);

    const changed = await request(harness.app)
      .put('/api/v1/users/me/password')
      .set(bearer(accessToken))
      .send({ currentPassword: PASSWORD, newPassword: 'N3wStrongPassword' });
    expect(changed.status).toBe(200);
    expect(changed.body.data).toEqual({ passwordChanged: true });

    // Every refresh token for the user is revoked.
    expect(harness.repository.refreshTokens.every((token) => token.revokedAt !== null)).toBe(true);
    const refreshAfterChange = await request(harness.app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken });
    expect(refreshAfterChange.status).toBe(401);

    const oldLogin = await request(harness.app)
      .post('/api/v1/auth/login')
      .send({ email: 'asha@example.com', password: PASSWORD });
    expect(oldLogin.status).toBe(401);

    const newLogin = await request(harness.app)
      .post('/api/v1/auth/login')
      .send({ email: 'asha@example.com', password: 'N3wStrongPassword' });
    expect(newLogin.status).toBe(200);
  });

  it('enforces role permissions on GET /roles', async () => {
    const registered = await registerUser(harness.app);
    const userToken = registered.body.data.tokens.accessToken as string;

    const forbidden = await request(harness.app).get('/api/v1/roles').set(bearer(userToken));
    expect(forbidden.status).toBe(403);
    expect(forbidden.body.error.code).toBe('FORBIDDEN');

    const adminHash = await bcrypt.hash(PASSWORD, 4);
    const admin = harness.repository.addUser({
      name: 'Platform Admin',
      email: 'admin@example.com',
      passwordHash: adminHash,
      roleSlugs: ['super-admin'],
    });
    const login = await request(harness.app)
      .post('/api/v1/auth/login')
      .send({ email: admin.email, password: PASSWORD });
    const adminToken = login.body.data.tokens.accessToken as string;

    expect(login.body.data.user.permissions).toEqual(['*']);

    const allowed = await request(harness.app).get('/api/v1/roles').set(bearer(adminToken));
    expect(allowed.status).toBe(200);
    expect(allowed.body.data.length).toBeGreaterThanOrEqual(2);
    expect(allowed.body.data.map((role: { slug: string }) => role.slug)).toEqual(
      expect.arrayContaining(['user', 'agent', 'admin', 'super-admin']),
    );
    expect(allowed.body.data[0].permissions).toBeInstanceOf(Array);
  });
});
