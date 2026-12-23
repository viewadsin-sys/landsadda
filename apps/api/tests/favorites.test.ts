import bcrypt from 'bcryptjs';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { createAuthService } from '../src/modules/auth/auth.service';
import type { AuthService } from '../src/modules/auth/auth.types';
import { createFavoriteService } from '../src/modules/favorites/favorites.service';
import type { FavoriteService } from '../src/modules/favorites/favorites.types';
import { createPropertyService } from '../src/modules/properties/properties.service';
import type { PropertyService } from '../src/modules/properties/properties.types';
import {
  createInMemoryAuthRepository,
  type InMemoryAuthRepository,
} from './helpers/inMemoryAuthRepository';
import {
  createInMemoryFavoriteRepository,
  type InMemoryFavoriteRepository,
} from './helpers/inMemoryFavoriteRepository';
import {
  createInMemoryPropertyRepository,
  PROPERTY_FIXTURES,
  type InMemoryPropertyRepository,
} from './helpers/inMemoryPropertyRepository';

const ACCESS_SECRET = 'unit-test-access-secret-that-is-at-least-32-characters';
const REFRESH_SECRET = 'unit-test-refresh-secret-that-is-at-least-32-characters';
const PASSWORD = 'Str0ngPassw0rd!';

interface Actor {
  id: string;
  token: string;
}

interface Harness {
  app: ReturnType<typeof createApp>;
  authRepository: InMemoryAuthRepository;
  propertyRepository: InMemoryPropertyRepository;
  favoriteRepository: InMemoryFavoriteRepository;
  authService: AuthService;
  propertyService: PropertyService;
  favoriteService: FavoriteService;
  clock: { now: Date };
}

function buildHarness(): Harness {
  const authRepository = createInMemoryAuthRepository();
  const clock = { now: new Date('2026-06-01T10:00:00.000Z') };
  const authService = createAuthService({
    repository: authRepository,
    accessSecret: ACCESS_SECRET,
    refreshSecret: REFRESH_SECRET,
    accessTtlSeconds: 900,
    refreshTtlDays: 30,
    bcryptRounds: 4,
    now: () => new Date(clock.now),
  });
  const propertyRepository = createInMemoryPropertyRepository({
    findUser: async (id) => {
      const account = await authRepository.findUserById(id);
      return account
        ? {
            id: account.id,
            name: account.name,
            email: account.email,
            status: account.status,
            deletedAt: account.deletedAt,
            roles: account.roles.map((role) => role.slug),
          }
        : null;
    },
  });
  const propertyService = createPropertyService({
    repository: propertyRepository,
    now: () => new Date(clock.now),
  });
  const favoriteRepository = createInMemoryFavoriteRepository(propertyRepository);
  const favoriteService = createFavoriteService({
    repository: favoriteRepository,
    propertyRepository,
    now: () => new Date(clock.now),
  });
  const app = createApp({ authService, propertyService, favoriteService });

  return {
    app,
    authRepository,
    propertyRepository,
    favoriteRepository,
    authService,
    propertyService,
    favoriteService,
    clock,
  };
}

async function createActor(
  harness: Harness,
  name: string,
  email: string,
  roleSlugs: string[],
): Promise<Actor> {
  const passwordHash = await bcrypt.hash(PASSWORD, 4);
  const user = harness.authRepository.addUser({ name, email, passwordHash, roleSlugs });
  const login = await request(harness.app)
    .post('/api/v1/auth/login')
    .send({ email, password: PASSWORD });

  expect(login.status).toBe(200);
  return { id: user.id, token: login.body.data.tokens.accessToken as string };
}

function bearer(token: string): Record<string, string> {
  return { Authorization: `Bearer ${token}` };
}

async function createProperty(
  harness: Harness,
  token: string,
  overrides: { title?: string; price?: number } = {},
) {
  const response = await request(harness.app)
    .post('/api/v1/properties')
    .set(bearer(token))
    .send({
      title: overrides.title ?? 'Gated Villa Plot in Shadnagar',
      description:
        'A 300 square yard DTCP approved villa plot in a gated layout with blacktop roads and clear title.',
      propertyTypeId: PROPERTY_FIXTURES.propertyTypes.openPlots,
      listingType: 'SALE',
      price: overrides.price ?? 4500000,
      area: 300,
      areaUnit: 'SQ_YARD',
      locationId: PROPERTY_FIXTURES.locations.shadnagar,
      address: 'Survey 45, Kadthal Road, Shadnagar, Telangana',
    });

  expect(response.status).toBe(201);
  return response.body.data.id as string;
}

async function publish(harness: Harness, token: string, id: string): Promise<void> {
  for (const action of ['submit', 'approve', 'publish']) {
    const response = await request(harness.app)
      .post(`/api/v1/properties/${id}/${action}`)
      .set(bearer(token));
    expect(response.status).toBe(200);
  }
}

function favorite(harness: Harness, token: string, propertyId: string) {
  return request(harness.app)
    .post('/api/v1/users/me/favorites')
    .set(bearer(token))
    .send({ propertyId });
}

describe('User favorites', () => {
  let harness: Harness;
  let admin: Actor;
  let user: Actor;
  let otherUser: Actor;
  let agent: Actor;

  beforeEach(async () => {
    harness = buildHarness();
    admin = await createActor(harness, 'Platform Admin', 'admin@example.com', ['admin']);
    user = await createActor(harness, 'Asha User', 'asha@example.com', ['user']);
    otherUser = await createActor(harness, 'Vikram User', 'vikram@example.com', ['user']);
    agent = await createActor(harness, 'Ravi Agent', 'agent@example.com', ['agent']);
  });

  it('requires authentication and the favorites.manage permission', async () => {
    const anonymous = await request(harness.app).get('/api/v1/users/me/favorites');
    expect(anonymous.status).toBe(401);
    expect(anonymous.body.error.code).toBe('UNAUTHORIZED');

    const agentList = await request(harness.app)
      .get('/api/v1/users/me/favorites')
      .set(bearer(agent.token));
    expect(agentList.status).toBe(403);
    expect(agentList.body.error.code).toBe('FORBIDDEN');

    const agentAdd = await favorite(harness, agent.token, '99999999-9999-4999-8999-999999999999');
    expect(agentAdd.status).toBe(403);
  });

  it('adds published properties once and rejects unknown or unpublished properties', async () => {
    const propertyId = await createProperty(harness, admin.token);
    const draftId = await createProperty(harness, admin.token, {
      title: 'Draft Plot in Shadnagar',
    });

    const beforePublish = await favorite(harness, user.token, propertyId);
    expect(beforePublish.status).toBe(404);
    expect(beforePublish.body.error.code).toBe('PROPERTY_NOT_FOUND');

    await publish(harness, admin.token, propertyId);

    const added = await favorite(harness, user.token, propertyId);
    expect(added.status).toBe(201);
    expect(added.body.data).toMatchObject({
      favorited: true,
      created: true,
      favoritedAt: '2026-06-01T10:00:00.000Z',
    });

    const duplicate = await favorite(harness, user.token, propertyId);
    expect(duplicate.status).toBe(200);
    expect(duplicate.body.data).toMatchObject({
      favorited: true,
      created: false,
      favoritedAt: '2026-06-01T10:00:00.000Z',
    });

    const draft = await favorite(harness, user.token, draftId);
    expect(draft.status).toBe(404);
    expect(draft.body.error.code).toBe('PROPERTY_NOT_FOUND');

    const unknown = await favorite(harness, user.token, '99999999-9999-4999-8999-999999999999');
    expect(unknown.status).toBe(404);

    const invalid = await request(harness.app)
      .post('/api/v1/users/me/favorites')
      .set(bearer(user.token))
      .send({ propertyId: 'not-a-uuid' });
    expect(invalid.status).toBe(422);
    expect(invalid.body.error.code).toBe('VALIDATION_ERROR');

    expect(harness.favoriteRepository.favorites).toHaveLength(1);
    expect(harness.favoriteRepository.auditLogs.map((entry) => entry.action)).toEqual([
      'favorite.added',
    ]);
  });

  it('lists favorites with property summaries, pagination, isolation and status filters', async () => {
    const ids: string[] = [];

    for (const [index, price] of [4500000, 5500000, 6500000].entries()) {
      const id = await createProperty(harness, admin.token, {
        title: `Gated Villa Plot ${index + 1} in Shadnagar`,
        price,
      });
      await publish(harness, admin.token, id);
      ids.push(id);
    }

    for (const id of ids) {
      harness.clock.now = new Date(harness.clock.now.getTime() + 1000);
      const added = await favorite(harness, user.token, id);
      expect(added.status).toBe(201);
    }

    const pageOne = await request(harness.app)
      .get('/api/v1/users/me/favorites?page=1&limit=2')
      .set(bearer(user.token));
    expect(pageOne.status).toBe(200);
    expect(pageOne.body.data).toHaveLength(2);
    expect(pageOne.body.data[0].property.id).toBe(ids[2]);
    expect(pageOne.body.data[0].property.title).toBe('Gated Villa Plot 3 in Shadnagar');
    expect(pageOne.body.data[0].property.price).toBe(6500000);
    expect(pageOne.body.data[0].property.primaryImage).toBeNull();
    expect(pageOne.body.data[0].favoritedAt).toBe('2026-06-01T10:00:03.000Z');
    expect(pageOne.body.meta.pagination).toEqual({
      page: 1,
      limit: 2,
      total: 3,
      totalPages: 2,
      hasNextPage: true,
      hasPreviousPage: false,
    });

    const pageTwo = await request(harness.app)
      .get('/api/v1/users/me/favorites?page=2&limit=2')
      .set(bearer(user.token));
    expect(pageTwo.status).toBe(200);
    expect(pageTwo.body.data).toHaveLength(1);
    expect(pageTwo.body.data[0].property.id).toBe(ids[0]);
    expect(pageTwo.body.meta.pagination.hasNextPage).toBe(false);
    expect(pageTwo.body.meta.pagination.hasPreviousPage).toBe(true);

    const otherList = await request(harness.app)
      .get('/api/v1/users/me/favorites')
      .set(bearer(otherUser.token));
    expect(otherList.status).toBe(200);
    expect(otherList.body.data).toEqual([]);
    expect(otherList.body.meta.pagination.total).toBe(0);

    // Archived properties stay in the table but are hidden from the list.
    const archived = await request(harness.app)
      .post(`/api/v1/properties/${ids[2]}/status`)
      .set(bearer(admin.token))
      .send({ status: 'ARCHIVED' });
    expect(archived.status).toBe(200);

    const afterArchive = await request(harness.app)
      .get('/api/v1/users/me/favorites')
      .set(bearer(user.token));
    expect(afterArchive.status).toBe(200);
    expect(afterArchive.body.data).toHaveLength(2);
    expect(afterArchive.body.meta.pagination.total).toBe(2);
    expect(
      afterArchive.body.data.every((item: { property: { id: string } }) => item.property.id !== ids[2]),
    ).toBe(true);
  });

  it('removes only the caller favorites and is idempotent', async () => {
    const propertyId = await createProperty(harness, admin.token);
    await publish(harness, admin.token, propertyId);
    expect((await favorite(harness, user.token, propertyId)).status).toBe(201);

    const otherRemoval = await request(harness.app)
      .delete(`/api/v1/users/me/favorites/${propertyId}`)
      .set(bearer(otherUser.token));
    expect(otherRemoval.status).toBe(200);
    expect(otherRemoval.body.data).toEqual({ removed: false });

    const ownerList = await request(harness.app)
      .get('/api/v1/users/me/favorites')
      .set(bearer(user.token));
    expect(ownerList.body.data).toHaveLength(1);

    const removed = await request(harness.app)
      .delete(`/api/v1/users/me/favorites/${propertyId}`)
      .set(bearer(user.token));
    expect(removed.status).toBe(200);
    expect(removed.body.data).toEqual({ removed: true });

    const repeated = await request(harness.app)
      .delete(`/api/v1/users/me/favorites/${propertyId}`)
      .set(bearer(user.token));
    expect(repeated.status).toBe(200);
    expect(repeated.body.data).toEqual({ removed: false });

    const emptyList = await request(harness.app)
      .get('/api/v1/users/me/favorites')
      .set(bearer(user.token));
    expect(emptyList.body.data).toEqual([]);

    expect(harness.favoriteRepository.auditLogs.map((entry) => entry.action)).toEqual([
      'favorite.added',
      'favorite.removed',
    ]);
  });
});
