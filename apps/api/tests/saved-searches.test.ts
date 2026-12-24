import bcrypt from 'bcryptjs';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { createAuthService } from '../src/modules/auth/auth.service';
import type { AuthService } from '../src/modules/auth/auth.types';
import { createPropertyService } from '../src/modules/properties/properties.service';
import type { PropertyService } from '../src/modules/properties/properties.types';
import { createSavedSearchService } from '../src/modules/saved-searches/saved-searches.service';
import type { SavedSearchService } from '../src/modules/saved-searches/saved-searches.types';
import {
  createInMemoryAuthRepository,
  type InMemoryAuthRepository,
} from './helpers/inMemoryAuthRepository';
import {
  createInMemoryPropertyRepository,
  PROPERTY_FIXTURES,
  type InMemoryPropertyRepository,
} from './helpers/inMemoryPropertyRepository';
import {
  createInMemorySavedSearchRepository,
  type InMemorySavedSearchRepository,
} from './helpers/inMemorySavedSearchRepository';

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
  savedSearchRepository: InMemorySavedSearchRepository;
  authService: AuthService;
  propertyService: PropertyService;
  savedSearchService: SavedSearchService;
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
  const savedSearchRepository = createInMemorySavedSearchRepository({
    now: () => new Date(clock.now),
  });
  const savedSearchService = createSavedSearchService({
    repository: savedSearchRepository,
    propertyService,
  });
  const app = createApp({ authService, propertyService, savedSearchService });

  return {
    app,
    authRepository,
    propertyRepository,
    savedSearchRepository,
    authService,
    propertyService,
    savedSearchService,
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
  overrides: {
    title?: string;
    price?: number;
    category?: 'openPlots' | 'apartments';
    description?: string;
  } = {},
) {
  const response = await request(harness.app)
    .post('/api/v1/properties')
    .set(bearer(token))
    .send({
      title: overrides.title ?? 'Gated Villa Plot in Shadnagar',
      description:
        overrides.description ??
        'A 300 square yard DTCP approved villa plot in a gated layout with blacktop roads and clear title.',
      propertyTypeId: PROPERTY_FIXTURES.propertyTypes[overrides.category ?? 'openPlots'],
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

function createSavedSearch(
  harness: Harness,
  token: string,
  body: Record<string, unknown>,
) {
  return request(harness.app)
    .post('/api/v1/users/me/saved-searches')
    .set(bearer(token))
    .send(body);
}

describe('Saved searches', () => {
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

  it('requires authentication and the saved_searches.manage permission', async () => {
    const anonymous = await request(harness.app).get('/api/v1/users/me/saved-searches');
    expect(anonymous.status).toBe(401);
    expect(anonymous.body.error.code).toBe('UNAUTHORIZED');

    const agentList = await request(harness.app)
      .get('/api/v1/users/me/saved-searches')
      .set(bearer(agent.token));
    expect(agentList.status).toBe(403);
    expect(agentList.body.error.code).toBe('FORBIDDEN');

    const agentCreate = await createSavedSearch(harness, agent.token, {
      name: 'Cheap plots',
      filters: { category: 'OPEN_PLOTS' },
    });
    expect(agentCreate.status).toBe(403);
  });

  it('creates a saved search with normalized filters and validates the filter set', async () => {
    const created = await createSavedSearch(harness, user.token, {
      name: 'Shadnagar plots under 50 lakh',
      filters: {
        q: '  Shadnagar  ',
        category: 'OPEN_PLOTS',
        minPrice: 1000000,
        maxPrice: 5000000,
        sort: 'price_asc',
      },
    });

    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({
      name: 'Shadnagar plots under 50 lakh',
      filters: {
        q: 'Shadnagar',
        category: 'OPEN_PLOTS',
        minPrice: 1000000,
        maxPrice: 5000000,
        sort: 'price_asc',
      },
      alertEnabled: false,
      lastNotifiedAt: null,
      createdAt: '2026-06-01T10:00:00.000Z',
      updatedAt: '2026-06-01T10:00:00.000Z',
    });
    expect(created.body.data.id).toEqual(expect.any(String));
    expect(harness.savedSearchRepository.auditLogs.map((entry) => entry.action)).toEqual([
      'saved_search.created',
    ]);

    const unknownFilter = await createSavedSearch(harness, user.token, {
      name: 'Unknown filter',
      filters: { category: 'OPEN_PLOTS', ownerId: 'abc' },
    });
    expect(unknownFilter.status).toBe(422);
    expect(unknownFilter.body.error.code).toBe('VALIDATION_ERROR');

    const badRange = await createSavedSearch(harness, user.token, {
      name: 'Bad price range',
      filters: { minPrice: 5000000, maxPrice: 1000000 },
    });
    expect(badRange.status).toBe(422);

    const badAreaRange = await createSavedSearch(harness, user.token, {
      name: 'Bad area range',
      filters: { minArea: 500, maxArea: 100 },
    });
    expect(badAreaRange.status).toBe(422);

    const badCategory = await createSavedSearch(harness, user.token, {
      name: 'Bad category',
      filters: { category: 'CASTLE' },
    });
    expect(badCategory.status).toBe(422);

    const shortName = await createSavedSearch(harness, user.token, {
      name: 'A',
      filters: {},
    });
    expect(shortName.status).toBe(422);

    const alertEnabled = await createSavedSearch(harness, user.token, {
      name: 'Featured plots with alerts',
      filters: { featured: true },
      alertEnabled: true,
    });
    expect(alertEnabled.status).toBe(201);
    expect(alertEnabled.body.data.alertEnabled).toBe(true);

    expect(harness.savedSearchRepository.searches).toHaveLength(2);
  });

  it('lists, reads, updates and deletes only the caller saved searches', async () => {
    harness.clock.now = new Date('2026-06-01T10:00:00.000Z');
    const first = await createSavedSearch(harness, user.token, {
      name: 'First search',
      filters: { category: 'OPEN_PLOTS' },
    });
    harness.clock.now = new Date('2026-06-01T10:01:00.000Z');
    const second = await createSavedSearch(harness, user.token, {
      name: 'Second search',
      filters: { listingType: 'RENT' },
    });
    harness.clock.now = new Date('2026-06-01T10:02:00.000Z');
    const third = await createSavedSearch(harness, user.token, {
      name: 'Third search',
      filters: { featured: true },
    });
    expect([first.status, second.status, third.status]).toEqual([201, 201, 201]);

    const pageOne = await request(harness.app)
      .get('/api/v1/users/me/saved-searches?page=1&limit=2')
      .set(bearer(user.token));
    expect(pageOne.status).toBe(200);
    expect(pageOne.body.data.map((item: { name: string }) => item.name)).toEqual([
      'Third search',
      'Second search',
    ]);
    expect(pageOne.body.meta.pagination).toEqual({
      page: 1,
      limit: 2,
      total: 3,
      totalPages: 2,
      hasNextPage: true,
      hasPreviousPage: false,
    });

    const pageTwo = await request(harness.app)
      .get('/api/v1/users/me/saved-searches?page=2&limit=2')
      .set(bearer(user.token));
    expect(pageTwo.body.data.map((item: { name: string }) => item.name)).toEqual(['First search']);
    expect(pageTwo.body.meta.pagination.hasNextPage).toBe(false);

    const otherList = await request(harness.app)
      .get('/api/v1/users/me/saved-searches')
      .set(bearer(otherUser.token));
    expect(otherList.body.data).toEqual([]);

    const id = first.body.data.id as string;
    const ownGet = await request(harness.app)
      .get(`/api/v1/users/me/saved-searches/${id}`)
      .set(bearer(user.token));
    expect(ownGet.status).toBe(200);
    expect(ownGet.body.data.name).toBe('First search');

    const otherGet = await request(harness.app)
      .get(`/api/v1/users/me/saved-searches/${id}`)
      .set(bearer(otherUser.token));
    expect(otherGet.status).toBe(404);
    expect(otherGet.body.error.code).toBe('SAVED_SEARCH_NOT_FOUND');

    harness.clock.now = new Date('2026-06-01T10:05:00.000Z');
    const updated = await request(harness.app)
      .patch(`/api/v1/users/me/saved-searches/${id}`)
      .set(bearer(user.token))
      .send({
        name: 'Updated search',
        filters: { category: 'APARTMENTS', maxPrice: 8000000 },
        alertEnabled: true,
      });
    expect(updated.status).toBe(200);
    expect(updated.body.data).toMatchObject({
      name: 'Updated search',
      filters: { category: 'APARTMENTS', maxPrice: 8000000 },
      alertEnabled: true,
      updatedAt: '2026-06-01T10:05:00.000Z',
    });

    const emptyPatch = await request(harness.app)
      .patch(`/api/v1/users/me/saved-searches/${id}`)
      .set(bearer(user.token))
      .send({});
    expect(emptyPatch.status).toBe(422);

    const otherPatch = await request(harness.app)
      .patch(`/api/v1/users/me/saved-searches/${id}`)
      .set(bearer(otherUser.token))
      .send({ name: 'Stolen search' });
    expect(otherPatch.status).toBe(404);

    const otherDelete = await request(harness.app)
      .delete(`/api/v1/users/me/saved-searches/${id}`)
      .set(bearer(otherUser.token));
    expect(otherDelete.status).toBe(404);

    const deleted = await request(harness.app)
      .delete(`/api/v1/users/me/saved-searches/${id}`)
      .set(bearer(user.token));
    expect(deleted.status).toBe(200);
    expect(deleted.body.data).toEqual({ deleted: true });

    const afterDelete = await request(harness.app)
      .get(`/api/v1/users/me/saved-searches/${id}`)
      .set(bearer(user.token));
    expect(afterDelete.status).toBe(404);

    const repeatedDelete = await request(harness.app)
      .delete(`/api/v1/users/me/saved-searches/${id}`)
      .set(bearer(user.token));
    expect(repeatedDelete.status).toBe(404);

    expect(harness.savedSearchRepository.auditLogs.map((entry) => entry.action)).toEqual(
      expect.arrayContaining([
        'saved_search.created',
        'saved_search.updated',
        'saved_search.deleted',
      ]),
    );
  });

  it('runs a saved search against published properties with the stored filters', async () => {
    const cheapPlot = await createProperty(harness, admin.token, {
      title: 'Affordable Plot in Shadnagar',
      price: 4200000,
    });
    const costlyPlot = await createProperty(harness, admin.token, {
      title: 'Premium Plot in Shadnagar',
      price: 9200000,
    });
    const apartment = await createProperty(harness, admin.token, {
      title: 'Lake View Apartment in Shadnagar',
      price: 4600000,
      category: 'apartments',
    });
    const draftPlot = await createProperty(harness, admin.token, {
      title: 'Draft Plot in Shadnagar',
      price: 3500000,
    });

    for (const id of [cheapPlot, costlyPlot, apartment]) {
      await publish(harness, admin.token, id);
    }

    const cheapSearch = await createSavedSearch(harness, user.token, {
      name: 'Open plots under 50 lakh',
      filters: { category: 'OPEN_PLOTS', maxPrice: 5000000 },
    });
    const cheapId = cheapSearch.body.data.id as string;

    const cheapResults = await request(harness.app)
      .get(`/api/v1/users/me/saved-searches/${cheapId}/results`)
      .set(bearer(user.token));
    expect(cheapResults.status).toBe(200);
    expect(cheapResults.body.data).toHaveLength(1);
    expect(cheapResults.body.data[0]).toMatchObject({
      id: cheapPlot,
      title: 'Affordable Plot in Shadnagar',
      price: 4200000,
      status: 'PUBLISHED',
    });
    expect(cheapResults.body.meta.pagination.total).toBe(1);
    expect(cheapResults.body.data.some((item: { id: string }) => item.id === draftPlot)).toBe(false);

    const sortedSearch = await createSavedSearch(harness, user.token, {
      name: 'All Shadnagar by price',
      filters: { q: 'Shadnagar', sort: 'price_desc' },
    });
    const sortedId = sortedSearch.body.data.id as string;

    const firstPage = await request(harness.app)
      .get(`/api/v1/users/me/saved-searches/${sortedId}/results?page=1&limit=2`)
      .set(bearer(user.token));
    expect(firstPage.status).toBe(200);
    expect(firstPage.body.data.map((item: { price: number }) => item.price)).toEqual([
      9200000, 4600000,
    ]);
    expect(firstPage.body.meta.pagination).toEqual({
      page: 1,
      limit: 2,
      total: 3,
      totalPages: 2,
      hasNextPage: true,
      hasPreviousPage: false,
    });

    const secondPage = await request(harness.app)
      .get(`/api/v1/users/me/saved-searches/${sortedId}/results?page=2&limit=2`)
      .set(bearer(user.token));
    expect(secondPage.body.data.map((item: { price: number }) => item.price)).toEqual([4200000]);

    const otherUserResults = await request(harness.app)
      .get(`/api/v1/users/me/saved-searches/${cheapId}/results`)
      .set(bearer(otherUser.token));
    expect(otherUserResults.status).toBe(404);
    expect(otherUserResults.body.error.code).toBe('SAVED_SEARCH_NOT_FOUND');

    const missingResults = await request(harness.app)
      .get('/api/v1/users/me/saved-searches/99999999-9999-4999-8999-999999999999/results')
      .set(bearer(user.token));
    expect(missingResults.status).toBe(404);

    // Archived properties disappear from saved search results.
    const archived = await request(harness.app)
      .post(`/api/v1/properties/${cheapPlot}/status`)
      .set(bearer(admin.token))
      .send({ status: 'ARCHIVED' });
    expect(archived.status).toBe(200);

    const afterArchive = await request(harness.app)
      .get(`/api/v1/users/me/saved-searches/${cheapId}/results`)
      .set(bearer(user.token));
    expect(afterArchive.body.data).toEqual([]);
    expect(afterArchive.body.meta.pagination.total).toBe(0);
  });

  it('stores and runs slug-based filters in saved searches', async () => {
    const plot = await createProperty(harness, admin.token, {
      title: 'Open Plot in Shadnagar',
    });
    const apartment = await createProperty(harness, admin.token, {
      title: 'Apartment in Shadnagar',
      category: 'apartments',
    });
    await publish(harness, admin.token, plot);
    await publish(harness, admin.token, apartment);

    const saved = await createSavedSearch(harness, user.token, {
      name: 'Shadnagar apartments',
      filters: { location: 'shadnagar', type: 'apartments', sort: 'oldest' },
    });
    expect(saved.status).toBe(201);
    expect(saved.body.data.filters).toEqual({
      location: 'shadnagar',
      type: 'apartments',
      sort: 'oldest',
    });

    const results = await request(harness.app)
      .get(`/api/v1/users/me/saved-searches/${saved.body.data.id as string}/results`)
      .set(bearer(user.token));
    expect(results.status).toBe(200);
    expect(results.body.data).toHaveLength(1);
    expect(results.body.data[0].id).toBe(apartment);

    const unknownLocation = await createSavedSearch(harness, user.token, {
      name: 'Atlantis plots',
      filters: { location: 'atlantis' },
    });
    const emptyResults = await request(harness.app)
      .get(
        `/api/v1/users/me/saved-searches/${unknownLocation.body.data.id as string}/results`,
      )
      .set(bearer(user.token));
    expect(emptyResults.status).toBe(200);
    expect(emptyResults.body.data).toEqual([]);

    const badSlug = await createSavedSearch(harness, user.token, {
      name: 'Bad slug search',
      filters: { type: 'Not A Slug' },
    });
    expect(badSlug.status).toBe(422);
    expect(badSlug.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('limits each user to 50 saved searches', async () => {
    for (let index = 0; index < 50; index += 1) {
      harness.clock.now = new Date(harness.clock.now.getTime() + 1000);
      await harness.savedSearchRepository.create({
        userId: otherUser.id,
        name: `Saved search ${index + 1}`,
        filters: { category: 'OPEN_PLOTS' },
        alertEnabled: false,
      });
    }

    const blocked = await createSavedSearch(harness, otherUser.token, {
      name: 'One too many',
      filters: { category: 'OPEN_PLOTS' },
    });
    expect(blocked.status).toBe(409);
    expect(blocked.body.error.code).toBe('SAVED_SEARCH_LIMIT_REACHED');

    // Another user is not affected by the limit.
    const allowed = await createSavedSearch(harness, user.token, {
      name: 'First search',
      filters: { category: 'OPEN_PLOTS' },
    });
    expect(allowed.status).toBe(201);
  });
});
