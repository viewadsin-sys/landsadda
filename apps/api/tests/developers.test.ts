import bcrypt from 'bcryptjs';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { createAuthService } from '../src/modules/auth/auth.service';
import type { AuthService } from '../src/modules/auth/auth.types';
import { createDeveloperService } from '../src/modules/developers/developers.service';
import type { DeveloperService } from '../src/modules/developers/developers.types';
import { createPropertyService } from '../src/modules/properties/properties.service';
import type { PropertyService } from '../src/modules/properties/properties.types';
import {
  createInMemoryAuthRepository,
  type InMemoryAuthRepository,
} from './helpers/inMemoryAuthRepository';
import {
  createInMemoryDeveloperRepository,
  DEVELOPER_FIXTURES,
  type InMemoryDeveloperRepository,
} from './helpers/inMemoryDeveloperRepository';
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
  developerRepository: InMemoryDeveloperRepository;
  authService: AuthService;
  propertyService: PropertyService;
  developerService: DeveloperService;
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
  const developerRepository = createInMemoryDeveloperRepository({
    propertyRepository,
    now: () => new Date(clock.now),
  });
  const developerService = createDeveloperService({
    repository: developerRepository,
    now: () => new Date(clock.now),
  });
  const app = createApp({ authService, propertyService, developerService });

  return {
    app,
    authRepository,
    propertyRepository,
    developerRepository,
    authService,
    propertyService,
    developerService,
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

function propertyPayload(overrides: Record<string, unknown> = {}) {
  return {
    title: 'Sunrise Gated Villa Plot in Shadnagar',
    description:
      'A 300 square yard DTCP approved villa plot in a gated layout with blacktop roads and clear title.',
    propertyTypeId: PROPERTY_FIXTURES.propertyTypes.openPlots,
    listingType: 'SALE',
    price: 4500000,
    area: 300,
    areaUnit: 'SQ_YARD',
    locationId: PROPERTY_FIXTURES.locations.shadnagar,
    address: 'Survey 45, Kadthal Road, Shadnagar, Telangana',
    developerId: DEVELOPER_FIXTURES.sunrise,
    ...overrides,
  };
}

async function createProperty(
  harness: Harness,
  token: string,
  overrides: Record<string, unknown> = {},
) {
  return request(harness.app)
    .post('/api/v1/properties')
    .set(bearer(token))
    .send(propertyPayload(overrides));
}

async function publishProperty(harness: Harness, token: string, id: string): Promise<void> {
  for (const action of ['submit', 'approve', 'publish']) {
    const response = await request(harness.app)
      .post(`/api/v1/properties/${id}/${action}`)
      .set(bearer(token));
    expect(response.status).toBe(200);
  }
}

describe('developers: public endpoints', () => {
  let harness: Harness;
  let admin: Actor;

  beforeEach(async () => {
    harness = buildHarness();
    admin = await createActor(harness, 'Platform Admin', 'admin@example.com', ['super-admin']);
  });

  it('lists active developers with filters, search and pagination', async () => {
    const all = await request(harness.app).get('/api/v1/developers');
    expect(all.status).toBe(200);
    expect(all.body.data.map((item: { slug: string }) => item.slug)).toEqual([
      'sunrise-developers',
      'green-valley-estates',
    ]);
    expect(all.body.data[0]).toMatchObject({
      name: 'Sunrise Developers',
      isFeatured: true,
      foundedYear: 2005,
      email: 'hello@sunrise.example.com',
      phone: '+919876543210',
    });
    expect(all.body.meta.pagination).toEqual({
      page: 1,
      limit: 12,
      total: 2,
      totalPages: 1,
      hasNextPage: false,
      hasPreviousPage: false,
    });

    const featured = await request(harness.app).get('/api/v1/developers?featured=true');
    expect(featured.body.data).toHaveLength(1);
    expect(featured.body.data[0].slug).toBe('sunrise-developers');

    const search = await request(harness.app).get('/api/v1/developers?q=green');
    expect(search.body.data).toHaveLength(1);
    expect(search.body.data[0].slug).toBe('green-valley-estates');

    const paged = await request(harness.app).get('/api/v1/developers?limit=1&page=2');
    expect(paged.body.data.map((item: { slug: string }) => item.slug)).toEqual([
      'green-valley-estates',
    ]);
    expect(paged.body.meta.pagination).toMatchObject({
      page: 2,
      total: 2,
      totalPages: 2,
      hasNextPage: false,
      hasPreviousPage: true,
    });

    const invalid = await request(harness.app).get('/api/v1/developers?featured=maybe');
    expect(invalid.status).toBe(422);
  });

  it('returns a developer page with published property count', async () => {
    const draft = await createProperty(harness, admin.token);
    expect(draft.status).toBe(201);

    const beforePublish = await request(harness.app).get('/api/v1/developers/sunrise-developers');
    expect(beforePublish.status).toBe(200);
    expect(beforePublish.body.data).toMatchObject({
      id: DEVELOPER_FIXTURES.sunrise,
      slug: 'sunrise-developers',
      seoTitle: 'Sunrise Developers Projects | LANDSADDA',
      publishedPropertyCount: 0,
    });

    await publishProperty(harness, admin.token, draft.body.data.id as string);

    await createProperty(harness, admin.token, {
      title: 'Green Valley Plot by Another Builder',
      developerId: DEVELOPER_FIXTURES.greenValley,
    });

    const afterPublish = await request(harness.app).get('/api/v1/developers/sunrise-developers');
    expect(afterPublish.body.data.publishedPropertyCount).toBe(1);

    const unknown = await request(harness.app).get('/api/v1/developers/nobody');
    expect(unknown.status).toBe(404);
    expect(unknown.body.error.code).toBe('DEVELOPER_NOT_FOUND');
  });
});

describe('developers: management', () => {
  let harness: Harness;
  let admin: Actor;
  let user: Actor;

  beforeEach(async () => {
    harness = buildHarness();
    admin = await createActor(harness, 'Platform Admin', 'admin@example.com', ['admin']);
    user = await createActor(harness, 'Asha User', 'asha@example.com', ['user']);
  });

  it('requires authentication and the taxonomies.manage permission', async () => {
    const anonymous = await request(harness.app)
      .post('/api/v1/developers')
      .send({ name: 'New Builder' });
    expect(anonymous.status).toBe(401);

    const forbiddenCreate = await request(harness.app)
      .post('/api/v1/developers')
      .set(bearer(user.token))
      .send({ name: 'New Builder' });
    expect(forbiddenCreate.status).toBe(403);
    expect(forbiddenCreate.body.error.code).toBe('FORBIDDEN');

    const forbiddenRead = await request(harness.app)
      .get(`/api/v1/developers/id/${DEVELOPER_FIXTURES.sunrise}`)
      .set(bearer(user.token));
    expect(forbiddenRead.status).toBe(403);

    const forbiddenDelete = await request(harness.app)
      .delete(`/api/v1/developers/${DEVELOPER_FIXTURES.greenValley}`)
      .set(bearer(user.token));
    expect(forbiddenDelete.status).toBe(403);
  });

  it('creates, reads, updates and validates developers', async () => {
    const created = await request(harness.app)
      .post('/api/v1/developers')
      .set(bearer(admin.token))
      .send({
        name: 'Lakeview Builders',
        description: 'A builder of gated communities near Hyderabad.',
        logoUrl: 'https://cdn.example.com/lakeview-logo.png',
        coverImageUrl: 'https://cdn.example.com/lakeview-cover.jpg',
        websiteUrl: 'https://lakeview.example.com',
        email: 'Sales@Lakeview.Example.com',
        phone: '98765 43210',
        foundedYear: 2010,
        headquarters: 'Hyderabad, Telangana',
        isFeatured: true,
        seoTitle: 'Lakeview Builders Projects | LANDSADDA',
        seoDescription: 'Explore Lakeview Builders projects.',
      });
    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({
      name: 'Lakeview Builders',
      slug: 'lakeview-builders',
      email: 'sales@lakeview.example.com',
      phone: '9876543210',
      foundedYear: 2010,
      isFeatured: true,
      isActive: true,
      publishedPropertyCount: 0,
    });

    const duplicateName = await request(harness.app)
      .post('/api/v1/developers')
      .set(bearer(admin.token))
      .send({ name: 'Lakeview Builders' });
    expect(duplicateName.status).toBe(201);
    expect(duplicateName.body.data.slug).toBe('lakeview-builders-2');

    const explicitSlug = await request(harness.app)
      .post('/api/v1/developers')
      .set(bearer(admin.token))
      .send({ name: 'Lakeview Estates', slug: 'lakeview', foundedYear: 2015 });
    expect(explicitSlug.status).toBe(201);
    expect(explicitSlug.body.data.slug).toBe('lakeview');

    const duplicateSlug = await request(harness.app)
      .post('/api/v1/developers')
      .set(bearer(admin.token))
      .send({ name: 'Lakeview Clone', slug: 'lakeview' });
    expect(duplicateSlug.status).toBe(409);
    expect(duplicateSlug.body.error.code).toBe('SLUG_CONFLICT');

    const badEmail = await request(harness.app)
      .post('/api/v1/developers')
      .set(bearer(admin.token))
      .send({ name: 'Bad Email Builder', email: 'not-an-email' });
    expect(badEmail.status).toBe(422);

    const badYear = await request(harness.app)
      .post('/api/v1/developers')
      .set(bearer(admin.token))
      .send({ name: 'Old Builder', foundedYear: 1600 });
    expect(badYear.status).toBe(422);

    const badPhone = await request(harness.app)
      .post('/api/v1/developers')
      .set(bearer(admin.token))
      .send({ name: 'Bad Phone Builder', phone: '12345' });
    expect(badPhone.status).toBe(422);

    const managed = await request(harness.app)
      .get(`/api/v1/developers/id/${created.body.data.id}`)
      .set(bearer(admin.token));
    expect(managed.status).toBe(200);
    expect(managed.body.data.slug).toBe('lakeview-builders');

    const updated = await request(harness.app)
      .patch(`/api/v1/developers/${created.body.data.id}`)
      .set(bearer(admin.token))
      .send({
        name: 'Lakeview Builders India',
        headquarters: null,
        foundedYear: 2011,
        isFeatured: false,
        websiteUrl: null,
      });
    expect(updated.status).toBe(200);
    expect(updated.body.data).toMatchObject({
      name: 'Lakeview Builders India',
      slug: 'lakeview-builders',
      headquarters: null,
      foundedYear: 2011,
      isFeatured: false,
      websiteUrl: null,
    });

    const emptyPatch = await request(harness.app)
      .patch(`/api/v1/developers/${created.body.data.id}`)
      .set(bearer(admin.token))
      .send({});
    expect(emptyPatch.status).toBe(422);

    const slugConflict = await request(harness.app)
      .patch(`/api/v1/developers/${created.body.data.id}`)
      .set(bearer(admin.token))
      .send({ slug: 'sunrise-developers' });
    expect(slugConflict.status).toBe(409);
    expect(slugConflict.body.error.code).toBe('SLUG_CONFLICT');

    const deactivated = await request(harness.app)
      .patch(`/api/v1/developers/${created.body.data.id}`)
      .set(bearer(admin.token))
      .send({ isActive: false });
    expect(deactivated.status).toBe(200);

    const publicInactive = await request(harness.app).get('/api/v1/developers/lakeview-builders');
    expect(publicInactive.status).toBe(404);

    const list = await request(harness.app).get('/api/v1/developers');
    expect(
      list.body.data.some((item: { id: string }) => item.id === created.body.data.id),
    ).toBe(false);
    expect(
      list.body.data.some((item: { slug: string }) => item.slug === 'lakeview-builders-2'),
    ).toBe(true);

    const unknown = await request(harness.app)
      .patch('/api/v1/developers/99999999-9999-4999-8999-999999999999')
      .set(bearer(admin.token))
      .send({ name: 'Nowhere' });
    expect(unknown.status).toBe(404);
    expect(unknown.body.error.code).toBe('DEVELOPER_NOT_FOUND');

    expect(harness.developerRepository.auditLogs.map((log) => log.action)).toEqual(
      expect.arrayContaining(['developer.created', 'developer.updated']),
    );
  });

  it('soft deletes developers that have no properties and blocks ones in use', async () => {
    const property = await createProperty(harness, admin.token);
    expect(property.status).toBe(201);

    const blocked = await request(harness.app)
      .delete(`/api/v1/developers/${DEVELOPER_FIXTURES.sunrise}`)
      .set(bearer(admin.token));
    expect(blocked.status).toBe(409);
    expect(blocked.body.error.code).toBe('DEVELOPER_IN_USE');

    const removeProperty = await request(harness.app)
      .delete(`/api/v1/properties/${property.body.data.id}`)
      .set(bearer(admin.token));
    expect(removeProperty.status).toBe(200);

    const deleted = await request(harness.app)
      .delete(`/api/v1/developers/${DEVELOPER_FIXTURES.sunrise}`)
      .set(bearer(admin.token));
    expect(deleted.status).toBe(200);
    expect(deleted.body.data).toEqual({ deleted: true });

    const publicDetail = await request(harness.app).get('/api/v1/developers/sunrise-developers');
    expect(publicDetail.status).toBe(404);

    const list = await request(harness.app).get('/api/v1/developers');
    expect(list.body.data.map((item: { slug: string }) => item.slug)).toEqual([
      'green-valley-estates',
    ]);

    const unknown = await request(harness.app)
      .delete('/api/v1/developers/99999999-9999-4999-8999-999999999999')
      .set(bearer(admin.token));
    expect(unknown.status).toBe(404);

    expect(harness.developerRepository.auditLogs.map((log) => log.action)).toContain(
      'developer.deleted',
    );
  });
});
