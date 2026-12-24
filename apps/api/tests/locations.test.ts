import bcrypt from 'bcryptjs';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { createAuthService } from '../src/modules/auth/auth.service';
import type { AuthService } from '../src/modules/auth/auth.types';
import { createLocationService } from '../src/modules/locations/locations.service';
import type { LocationService } from '../src/modules/locations/locations.types';
import { createPropertyService } from '../src/modules/properties/properties.service';
import type { PropertyService } from '../src/modules/properties/properties.types';
import {
  createInMemoryAuthRepository,
  type InMemoryAuthRepository,
} from './helpers/inMemoryAuthRepository';
import {
  createInMemoryLocationRepository,
  LOCATION_FIXTURES,
  type InMemoryLocationRepository,
} from './helpers/inMemoryLocationRepository';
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
  locationRepository: InMemoryLocationRepository;
  authService: AuthService;
  propertyService: PropertyService;
  locationService: LocationService;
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
  const locationRepository = createInMemoryLocationRepository({
    propertyRepository,
    now: () => new Date(clock.now),
  });
  const locationService = createLocationService({
    repository: locationRepository,
    now: () => new Date(clock.now),
  });
  const app = createApp({ authService, propertyService, locationService });

  return {
    app,
    authRepository,
    propertyRepository,
    locationRepository,
    authService,
    propertyService,
    locationService,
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

async function createAndPublishProperty(
  harness: Harness,
  token: string,
  overrides: Record<string, unknown> = {},
): Promise<string> {
  const created = await request(harness.app)
    .post('/api/v1/properties')
    .set(bearer(token))
    .send({
      title: 'Gated Villa Plot in Kadthal',
      description:
        'A 300 square yard DTCP approved villa plot in a gated layout with blacktop roads and clear title.',
      propertyTypeId: PROPERTY_FIXTURES.propertyTypes.openPlots,
      listingType: 'SALE',
      price: 4500000,
      area: 300,
      areaUnit: 'SQ_YARD',
      locationId: PROPERTY_FIXTURES.locations.kadthal,
      address: 'Survey 45, Kadthal Road, Shadnagar, Telangana',
      ...overrides,
    });

  expect(created.status).toBe(201);
  const id = created.body.data.id as string;

  for (const action of ['submit', 'approve', 'publish']) {
    const response = await request(harness.app)
      .post(`/api/v1/properties/${id}/${action}`)
      .set(bearer(token));
    expect(response.status).toBe(200);
  }

  return id;
}

describe('locations: public endpoints', () => {
  let harness: Harness;
  let admin: Actor;

  beforeEach(async () => {
    harness = buildHarness();
    admin = await createActor(harness, 'Platform Admin', 'admin@example.com', ['super-admin']);
  });

  it('lists active locations with filters, search and pagination', async () => {
    const all = await request(harness.app).get('/api/v1/locations');
    expect(all.status).toBe(200);
    expect(all.body.data.map((item: { slug: string }) => item.slug)).toEqual([
      'hyderabad',
      'india',
      'kadthal',
      'rameshwaram',
      'shadnagar',
      'telangana',
    ]);
    expect(all.body.meta.pagination).toEqual({
      page: 1,
      limit: 50,
      total: 6,
      totalPages: 1,
      hasNextPage: false,
      hasPreviousPage: false,
    });

    const villages = await request(harness.app).get('/api/v1/locations?type=VILLAGE');
    expect(villages.status).toBe(200);
    expect(villages.body.data.map((item: { slug: string }) => item.slug)).toEqual([
      'kadthal',
      'rameshwaram',
    ]);

    const children = await request(harness.app).get('/api/v1/locations?parent=shadnagar');
    expect(children.status).toBe(200);
    expect(children.body.data.map((item: { slug: string }) => item.slug)).toEqual([
      'kadthal',
      'rameshwaram',
    ]);

    const byParentId = await request(harness.app).get(
      `/api/v1/locations?parentId=${LOCATION_FIXTURES.shadnagar}`,
    );
    expect(byParentId.body.data.map((item: { slug: string }) => item.slug)).toEqual([
      'kadthal',
      'rameshwaram',
    ]);

    const featured = await request(harness.app).get('/api/v1/locations?featured=true');
    expect(featured.body.data.map((item: { slug: string }) => item.slug)).toEqual([
      'hyderabad',
      'kadthal',
      'shadnagar',
      'telangana',
    ]);

    const search = await request(harness.app).get('/api/v1/locations?q=shad');
    expect(search.body.data).toHaveLength(1);
    expect(search.body.data[0].slug).toBe('shadnagar');

    const paged = await request(harness.app).get('/api/v1/locations?limit=2&page=2');
    expect(paged.body.data.map((item: { slug: string }) => item.slug)).toEqual([
      'kadthal',
      'rameshwaram',
    ]);
    expect(paged.body.meta.pagination).toMatchObject({
      page: 2,
      total: 6,
      totalPages: 3,
      hasNextPage: true,
      hasPreviousPage: true,
    });

    const unknownParent = await request(harness.app).get('/api/v1/locations?parent=atlantis');
    expect(unknownParent.status).toBe(200);
    expect(unknownParent.body.data).toEqual([]);

    const conflict = await request(harness.app).get(
      `/api/v1/locations?parent=shadnagar&parentId=${LOCATION_FIXTURES.shadnagar}`,
    );
    expect(conflict.status).toBe(422);

    const badType = await request(harness.app).get('/api/v1/locations?type=PLANET');
    expect(badType.status).toBe(422);
  });

  it('returns featured locations, the hierarchy tree and SEO location pages', async () => {
    const featured = await request(harness.app).get('/api/v1/locations/featured?limit=2');
    expect(featured.status).toBe(200);
    expect(featured.body.data).toHaveLength(2);
    expect(featured.body.data.every((item: { isFeatured: boolean }) => item.isFeatured)).toBe(true);

    const tree = await request(harness.app).get('/api/v1/locations/tree');
    expect(tree.status).toBe(200);
    expect(tree.body.data).toHaveLength(1);
    expect(tree.body.data[0]).toMatchObject({ slug: 'india', type: 'COUNTRY' });
    expect(tree.body.data[0].children[0]).toMatchObject({ slug: 'telangana', type: 'STATE' });
    expect(tree.body.data[0].children[0].children[0]).toMatchObject({
      slug: 'hyderabad',
      type: 'CITY',
    });
    expect(
      tree.body.data[0].children[0].children[0].children[0].children.map(
        (item: { slug: string }) => item.slug,
      ),
    ).toEqual(['kadthal', 'rameshwaram']);

    const detail = await request(harness.app).get('/api/v1/locations/shadnagar');
    expect(detail.status).toBe(200);
    expect(detail.body.data).toMatchObject({
      id: LOCATION_FIXTURES.shadnagar,
      name: 'Shadnagar',
      slug: 'shadnagar',
      type: 'MANDAL',
      parentId: LOCATION_FIXTURES.hyderabad,
      latitude: 17.07,
      longitude: 78.205,
      seoTitle: 'Open Plots and Villa Plots in Shadnagar | LANDSADDA',
      publishedPropertyCount: 0,
    });
    expect(detail.body.data.breadcrumbs.map((item: { slug: string }) => item.slug)).toEqual([
      'india',
      'telangana',
      'hyderabad',
      'shadnagar',
    ]);
    expect(detail.body.data.children.map((item: { slug: string }) => item.slug)).toEqual([
      'kadthal',
      'rameshwaram',
    ]);

    const unknown = await request(harness.app).get('/api/v1/locations/atlantis');
    expect(unknown.status).toBe(404);
    expect(unknown.body.error.code).toBe('LOCATION_NOT_FOUND');

    const inactive = await request(harness.app).get('/api/v1/locations/old-village');
    expect(inactive.status).toBe(404);
    expect(inactive.body.error.code).toBe('LOCATION_NOT_FOUND');
  });

  it('counts published properties in a location and its active children', async () => {
    await createAndPublishProperty(harness, admin.token);

    const draft = await request(harness.app)
      .post('/api/v1/properties')
      .set(bearer(admin.token))
      .send({
        title: 'Draft Plot in Shadnagar',
        description:
          'A 200 square yard plot in Shadnagar with clear title and approved layout papers.',
        propertyTypeId: PROPERTY_FIXTURES.propertyTypes.openPlots,
        listingType: 'SALE',
        price: 3500000,
        area: 200,
        areaUnit: 'SQ_YARD',
        locationId: PROPERTY_FIXTURES.locations.shadnagar,
        address: 'Survey 12, Shadnagar, Telangana',
      });
    expect(draft.status).toBe(201);

    const shadnagar = await request(harness.app).get('/api/v1/locations/shadnagar');
    expect(shadnagar.body.data.publishedPropertyCount).toBe(1);

    const hyderabad = await request(harness.app).get('/api/v1/locations/hyderabad');
    expect(hyderabad.body.data.publishedPropertyCount).toBe(1);

    const kadthal = await request(harness.app).get('/api/v1/locations/kadthal');
    expect(kadthal.body.data.publishedPropertyCount).toBe(1);

    const rameshwaram = await request(harness.app).get('/api/v1/locations/rameshwaram');
    expect(rameshwaram.body.data.publishedPropertyCount).toBe(0);
  });
});

describe('locations: management', () => {
  let harness: Harness;
  let admin: Actor;
  let user: Actor;

  beforeEach(async () => {
    harness = buildHarness();
    admin = await createActor(harness, 'Platform Admin', 'admin@example.com', ['admin']);
    user = await createActor(harness, 'Asha User', 'asha@example.com', ['user']);
  });

  it('requires authentication and the taxonomies.manage permission', async () => {
    const anonymousList = await request(harness.app).post('/api/v1/locations').send({
      name: 'Canada',
      type: 'COUNTRY',
    });
    expect(anonymousList.status).toBe(401);

    const forbiddenCreate = await request(harness.app)
      .post('/api/v1/locations')
      .set(bearer(user.token))
      .send({ name: 'Canada', type: 'COUNTRY' });
    expect(forbiddenCreate.status).toBe(403);
    expect(forbiddenCreate.body.error.code).toBe('FORBIDDEN');

    const forbiddenRead = await request(harness.app)
      .get(`/api/v1/locations/id/${LOCATION_FIXTURES.shadnagar}`)
      .set(bearer(user.token));
    expect(forbiddenRead.status).toBe(403);

    const forbiddenUpdate = await request(harness.app)
      .patch(`/api/v1/locations/${LOCATION_FIXTURES.shadnagar}`)
      .set(bearer(user.token))
      .send({ name: 'New Shadnagar' });
    expect(forbiddenUpdate.status).toBe(403);

    const forbiddenDelete = await request(harness.app)
      .delete(`/api/v1/locations/${LOCATION_FIXTURES.kadthal}`)
      .set(bearer(user.token));
    expect(forbiddenDelete.status).toBe(403);
  });

  it('creates a location hierarchy with generated unique slugs and audit logs', async () => {
    const country = await request(harness.app)
      .post('/api/v1/locations')
      .set(bearer(admin.token))
      .send({
        name: 'Canada',
        type: 'COUNTRY',
        description: 'Locations in Canada.',
        latitude: 56.1304,
        longitude: -106.3468,
        seoTitle: 'Real Estate in Canada | LANDSADDA',
        seoDescription: 'Explore real estate in Canada.',
      });
    expect(country.status).toBe(201);
    expect(country.body.data).toMatchObject({
      name: 'Canada',
      slug: 'canada',
      type: 'COUNTRY',
      parentId: null,
      latitude: 56.1304,
      longitude: -106.3468,
      isFeatured: false,
      isActive: true,
      publishedPropertyCount: 0,
    });
    expect(country.body.data.breadcrumbs.map((item: { slug: string }) => item.slug)).toEqual([
      'canada',
    ]);

    const province = await request(harness.app)
      .post('/api/v1/locations')
      .set(bearer(admin.token))
      .send({ name: 'Ontario', type: 'STATE', parentId: country.body.data.id });
    expect(province.status).toBe(201);
    expect(province.body.data.slug).toBe('ontario');

    const duplicateName = await request(harness.app)
      .post('/api/v1/locations')
      .set(bearer(admin.token))
      .send({ name: 'Ontario', type: 'STATE', parentId: country.body.data.id });
    expect(duplicateName.body.data.slug).toBe('ontario-2');

    const explicitSlug = await request(harness.app)
      .post('/api/v1/locations')
      .set(bearer(admin.token))
      .send({
        name: 'Toronto',
        slug: 'toronto',
        type: 'CITY',
        parentId: province.body.data.id,
        seoTitle: 'Real Estate in Toronto | LANDSADDA',
      });
    expect(explicitSlug.status).toBe(201);
    expect(explicitSlug.body.data.slug).toBe('toronto');
    expect(explicitSlug.body.data.breadcrumbs.map((item: { slug: string }) => item.slug)).toEqual([
      'canada',
      'ontario',
      'toronto',
    ]);

    const duplicateSlug = await request(harness.app)
      .post('/api/v1/locations')
      .set(bearer(admin.token))
      .send({ name: 'Other City', slug: 'toronto', type: 'CITY', parentId: province.body.data.id });
    expect(duplicateSlug.status).toBe(409);
    expect(duplicateSlug.body.error.code).toBe('SLUG_CONFLICT');

    const countryWithParent = await request(harness.app)
      .post('/api/v1/locations')
      .set(bearer(admin.token))
      .send({ name: 'Mexico', type: 'COUNTRY', parentId: country.body.data.id });
    expect(countryWithParent.status).toBe(400);
    expect(countryWithParent.body.error.code).toBe('INVALID_LOCATION_PARENT');

    const stateWithoutParent = await request(harness.app)
      .post('/api/v1/locations')
      .set(bearer(admin.token))
      .send({ name: 'Quebec', type: 'STATE' });
    expect(stateWithoutParent.status).toBe(400);
    expect(stateWithoutParent.body.error.code).toBe('INVALID_LOCATION_PARENT');

    const stateUnderCity = await request(harness.app)
      .post('/api/v1/locations')
      .set(bearer(admin.token))
      .send({ name: 'Wrong State', type: 'STATE', parentId: explicitSlug.body.data.id });
    expect(stateUnderCity.status).toBe(400);
    expect(stateUnderCity.body.error.code).toBe('INVALID_LOCATION_PARENT');

    const missingParent = await request(harness.app)
      .post('/api/v1/locations')
      .set(bearer(admin.token))
      .send({
        name: 'Ghost Town',
        type: 'CITY',
        parentId: '99999999-9999-4999-8999-999999999999',
      });
    expect(missingParent.status).toBe(400);
    expect(missingParent.body.error.code).toBe('INVALID_LOCATION_PARENT');

    const halfCoordinates = await request(harness.app)
      .post('/api/v1/locations')
      .set(bearer(admin.token))
      .send({ name: 'Half Coordinates', type: 'COUNTRY', latitude: 12 });
    expect(halfCoordinates.status).toBe(422);

    const badSlug = await request(harness.app)
      .post('/api/v1/locations')
      .set(bearer(admin.token))
      .send({ name: 'Bad Slug', slug: 'Bad Slug!', type: 'COUNTRY' });
    expect(badSlug.status).toBe(422);

    const createdLogs = harness.locationRepository.auditLogs.filter(
      (log) => log.action === 'location.created',
    );
    expect(createdLogs).toHaveLength(4);
    expect(createdLogs[0]).toMatchObject({
      entityType: 'location',
      userId: admin.id,
      newValues: { slug: 'canada', type: 'COUNTRY', parentId: null },
    });
  });

  it('updates, moves, deactivates and validates the location hierarchy', async () => {
    const updated = await request(harness.app)
      .patch(`/api/v1/locations/${LOCATION_FIXTURES.rameshwaram}`)
      .set(bearer(admin.token))
      .send({
        name: 'Rameshwaram Village',
        description: 'A quiet village near Shadnagar.',
        seoTitle: 'Plots in Rameshwaram Village | LANDSADDA',
        isFeatured: true,
        latitude: 17.026,
        longitude: 78.176,
      });
    expect(updated.status).toBe(200);
    expect(updated.body.data).toMatchObject({
      name: 'Rameshwaram Village',
      slug: 'rameshwaram',
      isFeatured: true,
      latitude: 17.026,
      longitude: 78.176,
    });

    const managed = await request(harness.app)
      .get(`/api/v1/locations/id/${LOCATION_FIXTURES.inactiveVillage}`)
      .set(bearer(admin.token));
    expect(managed.status).toBe(200);
    expect(managed.body.data).toMatchObject({ slug: 'old-village', isActive: false });
    expect(
      managed.body.data.children.map((item: { slug: string }) => item.slug),
    ).toEqual([]);

    const managedParent = await request(harness.app)
      .get(`/api/v1/locations/id/${LOCATION_FIXTURES.shadnagar}`)
      .set(bearer(admin.token));
    expect(managedParent.body.data.children.map((item: { slug: string }) => item.slug)).toEqual([
      'kadthal',
      'old-village',
      'rameshwaram',
    ]);

    const halfCoordinates = await request(harness.app)
      .patch(`/api/v1/locations/${LOCATION_FIXTURES.rameshwaram}`)
      .set(bearer(admin.token))
      .send({ latitude: 17.1 });
    expect(halfCoordinates.status).toBe(422);

    const emptyPatch = await request(harness.app)
      .patch(`/api/v1/locations/${LOCATION_FIXTURES.rameshwaram}`)
      .set(bearer(admin.token))
      .send({});
    expect(emptyPatch.status).toBe(422);

    const clearCoordinates = await request(harness.app)
      .patch(`/api/v1/locations/${LOCATION_FIXTURES.rameshwaram}`)
      .set(bearer(admin.token))
      .send({ latitude: null, longitude: null });
    expect(clearCoordinates.status).toBe(200);
    expect(clearCoordinates.body.data.latitude).toBeNull();

    const newMandal = await request(harness.app)
      .post('/api/v1/locations')
      .set(bearer(admin.token))
      .send({
        name: 'Kothur',
        type: 'MANDAL',
        parentId: LOCATION_FIXTURES.hyderabad,
      });
    expect(newMandal.status).toBe(201);

    const moved = await request(harness.app)
      .patch(`/api/v1/locations/${LOCATION_FIXTURES.kadthal}`)
      .set(bearer(admin.token))
      .send({ parentId: newMandal.body.data.id });
    expect(moved.status).toBe(200);
    expect(moved.body.data.parentId).toBe(newMandal.body.data.id);
    expect(moved.body.data.breadcrumbs.map((item: { slug: string }) => item.slug)).toEqual([
      'india',
      'telangana',
      'hyderabad',
      'kothur',
      'kadthal',
    ]);

    const cycle = await request(harness.app)
      .patch(`/api/v1/locations/${LOCATION_FIXTURES.shadnagar}`)
      .set(bearer(admin.token))
      .send({ parentId: LOCATION_FIXTURES.kadthal });
    expect(cycle.status).toBe(400);
    expect(cycle.body.error.code).toBe('INVALID_LOCATION_PARENT');

    const selfParent = await request(harness.app)
      .patch(`/api/v1/locations/${LOCATION_FIXTURES.hyderabad}`)
      .set(bearer(admin.token))
      .send({ parentId: LOCATION_FIXTURES.hyderabad });
    expect(selfParent.status).toBe(400);

    const badChildType = await request(harness.app)
      .patch(`/api/v1/locations/${LOCATION_FIXTURES.shadnagar}`)
      .set(bearer(admin.token))
      .send({ type: 'VILLAGE' });
    expect(badChildType.status).toBe(400);
    expect(badChildType.body.error.code).toBe('INVALID_LOCATION_PARENT');

    const slugConflict = await request(harness.app)
      .patch(`/api/v1/locations/${LOCATION_FIXTURES.kadthal}`)
      .set(bearer(admin.token))
      .send({ slug: 'shadnagar' });
    expect(slugConflict.status).toBe(409);
    expect(slugConflict.body.error.code).toBe('SLUG_CONFLICT');

    const deactivated = await request(harness.app)
      .patch(`/api/v1/locations/${LOCATION_FIXTURES.rameshwaram}`)
      .set(bearer(admin.token))
      .send({ isActive: false });
    expect(deactivated.status).toBe(200);
    expect(deactivated.body.data.isActive).toBe(false);

    const publicInactive = await request(harness.app).get('/api/v1/locations/rameshwaram');
    expect(publicInactive.status).toBe(404);

    const unknown = await request(harness.app)
      .patch('/api/v1/locations/99999999-9999-4999-8999-999999999999')
      .set(bearer(admin.token))
      .send({ name: 'Nowhere' });
    expect(unknown.status).toBe(404);
    expect(unknown.body.error.code).toBe('LOCATION_NOT_FOUND');

    expect(
      harness.locationRepository.auditLogs.map((log) => log.action),
    ).toEqual(expect.arrayContaining(['location.updated', 'location.created']));
  });

  it('soft deletes leaf locations and blocks locations with children or properties', async () => {
    const draftProperty = await request(harness.app)
      .post('/api/v1/properties')
      .set(bearer(admin.token))
      .send({
        title: 'Draft Plot in Kadthal',
        description:
          'A 300 square yard DTCP approved plot in Kadthal with clear title and road access.',
        propertyTypeId: PROPERTY_FIXTURES.propertyTypes.openPlots,
        listingType: 'SALE',
        price: 4500000,
        area: 300,
        areaUnit: 'SQ_YARD',
        locationId: PROPERTY_FIXTURES.locations.kadthal,
        address: 'Survey 45, Kadthal, Shadnagar, Telangana',
      });
    expect(draftProperty.status).toBe(201);

    const blockedByProperty = await request(harness.app)
      .delete(`/api/v1/locations/${LOCATION_FIXTURES.kadthal}`)
      .set(bearer(admin.token));
    expect(blockedByProperty.status).toBe(409);
    expect(blockedByProperty.body.error.code).toBe('LOCATION_IN_USE');

    const blockedByChildren = await request(harness.app)
      .delete(`/api/v1/locations/${LOCATION_FIXTURES.shadnagar}`)
      .set(bearer(admin.token));
    expect(blockedByChildren.status).toBe(409);
    expect(blockedByChildren.body.error.code).toBe('LOCATION_HAS_CHILDREN');

    const removeProperty = await request(harness.app)
      .delete(`/api/v1/properties/${draftProperty.body.data.id}`)
      .set(bearer(admin.token));
    expect(removeProperty.status).toBe(200);

    const deleted = await request(harness.app)
      .delete(`/api/v1/locations/${LOCATION_FIXTURES.kadthal}`)
      .set(bearer(admin.token));
    expect(deleted.status).toBe(200);
    expect(deleted.body.data).toEqual({ deleted: true });

    const publicDetail = await request(harness.app).get('/api/v1/locations/kadthal');
    expect(publicDetail.status).toBe(404);

    const list = await request(harness.app).get('/api/v1/locations?q=kadthal');
    expect(list.body.data).toEqual([]);

    const unknown = await request(harness.app)
      .delete('/api/v1/locations/99999999-9999-4999-8999-999999999999')
      .set(bearer(admin.token));
    expect(unknown.status).toBe(404);

    expect(harness.locationRepository.auditLogs.map((log) => log.action)).toContain(
      'location.deleted',
    );
  });
});
