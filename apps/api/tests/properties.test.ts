import bcrypt from 'bcryptjs';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { createAuthService } from '../src/modules/auth/auth.service';
import type { AuthService } from '../src/modules/auth/auth.types';
import { createPropertyService } from '../src/modules/properties/properties.service';
import type { PropertyService } from '../src/modules/properties/properties.types';
import {
  createInMemoryAuthRepository,
  type InMemoryAuthRepository,
} from './helpers/inMemoryAuthRepository';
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
  email: string;
  token: string;
}

interface Harness {
  app: ReturnType<typeof createApp>;
  authRepository: InMemoryAuthRepository;
  propertyRepository: InMemoryPropertyRepository;
  authService: AuthService;
  propertyService: PropertyService;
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
  const app = createApp({ authService, propertyService });

  return { app, authRepository, propertyRepository, authService, propertyService, clock };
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

  return { id: user.id, email, token: login.body.data.tokens.accessToken as string };
}

function bearer(token: string): Record<string, string> {
  return { Authorization: `Bearer ${token}` };
}

function propertyPayload(overrides: Record<string, unknown> = {}) {
  return {
    title: 'Gated Villa Plot in Shadnagar',
    description:
      'A 300 square yard DTCP approved villa plot in a gated layout with blacktop roads, water supply and clear title.',
    propertyTypeId: PROPERTY_FIXTURES.propertyTypes.openPlots,
    listingType: 'SALE',
    price: 4500000,
    pricePerSqYard: 15000,
    area: 300,
    areaUnit: 'SQ_YARD',
    locationId: PROPERTY_FIXTURES.locations.shadnagar,
    address: 'Survey 45, Kadthal Road, Shadnagar, Telangana',
    latitude: 17.048,
    longitude: 78.314,
    facing: 'EAST',
    approvalType: 'DTCP',
    reraNumber: 'P02400001234',
    developerId: PROPERTY_FIXTURES.developer,
    seoTitle: 'Villa Plot in Shadnagar | LANDSADDA',
    seoDescription: 'DTCP approved 300 sq yd villa plot in Shadnagar.',
    amenityIds: [PROPERTY_FIXTURES.amenities.gatedCommunity, PROPERTY_FIXTURES.amenities.waterSupply],
    specifications: [
      { name: 'Plot dimensions', value: '30 x 50 ft' },
      { name: 'Road width', value: '40 ft' },
    ],
    ...overrides,
  };
}

async function createProperty(harness: Harness, token: string, overrides: Record<string, unknown> = {}) {
  return request(harness.app)
    .post('/api/v1/properties')
    .set(bearer(token))
    .send(propertyPayload(overrides));
}

async function publishProperty(harness: Harness, adminToken: string, id: string) {
  const submitted = await request(harness.app)
    .post(`/api/v1/properties/${id}/submit`)
    .set(bearer(adminToken));
  expect(submitted.status).toBe(200);

  const approved = await request(harness.app)
    .post(`/api/v1/properties/${id}/approve`)
    .set(bearer(adminToken));
  expect(approved.status).toBe(200);

  const published = await request(harness.app)
    .post(`/api/v1/properties/${id}/publish`)
    .set(bearer(adminToken));
  expect(published.status).toBe(200);

  return published;
}

describe('properties: create, read and update', () => {
  let harness: Harness;
  let admin: Actor;
  let normalUser: Actor;

  beforeEach(async () => {
    harness = buildHarness();
    admin = await createActor(harness, 'Platform Admin', 'admin@example.com', ['super-admin']);
    normalUser = await createActor(harness, 'Asha Rao', 'asha@example.com', ['user']);
  });

  it('creates a draft property with mirrored category, relations and audit log', async () => {
    const response = await createProperty(harness, admin.token);

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.data).toMatchObject({
      title: 'Gated Villa Plot in Shadnagar',
      slug: 'gated-villa-plot-in-shadnagar',
      category: 'OPEN_PLOTS',
      listingType: 'SALE',
      status: 'DRAFT',
      price: 4500000,
      pricePerSqYard: 15000,
      area: 300,
      areaUnit: 'SQ_YARD',
      address: 'Survey 45, Kadthal Road, Shadnagar, Telangana',
      facing: 'EAST',
      approvalType: 'DTCP',
      reraNumber: 'P02400001234',
      isFeatured: false,
      propertyType: { id: PROPERTY_FIXTURES.propertyTypes.openPlots, name: 'Open Plots' },
      location: { id: PROPERTY_FIXTURES.locations.shadnagar, name: 'Shadnagar' },
      developer: { id: PROPERTY_FIXTURES.developer, name: 'Sunrise Developers' },
      createdBy: { id: admin.id, name: 'Platform Admin' },
      assignedAgent: null,
      submittedAt: null,
      approvedAt: null,
      publishedAt: null,
    });
    expect(response.body.data.amenities).toHaveLength(2);
    expect(response.body.data.specifications).toMatchObject([
      { name: 'Plot dimensions', value: '30 x 50 ft', sortOrder: 0 },
      { name: 'Road width', value: '40 ft', sortOrder: 1 },
    ]);
    expect(response.body.data.images).toEqual([]);
    expect(response.body.data.primaryImage).toBeNull();
    expect(harness.propertyRepository.auditLogs.map((log) => log.action)).toContain(
      'property.created',
    );
  });

  it('generates unique slugs for duplicate titles', async () => {
    const first = await createProperty(harness, admin.token);
    const second = await createProperty(harness, admin.token);

    expect(first.body.data.slug).toBe('gated-villa-plot-in-shadnagar');
    expect(second.body.data.slug).toBe('gated-villa-plot-in-shadnagar-2');
    const third = await createProperty(harness, admin.token, {
      title: 'Gated Villa Plot in Shadnagar!!',
    });
    expect(third.body.data.slug).toBe('gated-villa-plot-in-shadnagar-3');
  });

  it('forbids property creation for a normal user', async () => {
    const response = await request(harness.app)
      .post('/api/v1/properties')
      .set(bearer(normalUser.token))
      .send(propertyPayload());

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('FORBIDDEN');
  });

  it('requires authentication to create a property', async () => {
    const response = await request(harness.app).post('/api/v1/properties').send(propertyPayload());

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
  });

  it('validates create input', async () => {
    const response = await request(harness.app)
      .post('/api/v1/properties')
      .set(bearer(admin.token))
      .send({
        title: 'Bad',
        description: 'Too short',
        price: -5,
        area: 0,
        listingType: 'LEASE',
        areaUnit: 'MILES',
      });

    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    const paths = response.body.error.details.map((item: { path: string }) => item.path);
    expect(paths).toEqual(
      expect.arrayContaining([
        'title',
        'description',
        'price',
        'area',
        'listingType',
        'areaUnit',
        'propertyTypeId',
        'locationId',
        'address',
      ]),
    );
  });

  it('rejects invalid relation ids with 400 errors', async () => {
    const missingId = '99999999-9999-4999-8999-999999999999';

    const badType = await createProperty(harness, admin.token, { propertyTypeId: missingId });
    expect(badType.status).toBe(400);
    expect(badType.body.error.code).toBe('INVALID_PROPERTY_TYPE');

    const badLocation = await createProperty(harness, admin.token, { locationId: missingId });
    expect(badLocation.status).toBe(400);
    expect(badLocation.body.error.code).toBe('INVALID_LOCATION');

    const badDeveloper = await createProperty(harness, admin.token, { developerId: missingId });
    expect(badDeveloper.status).toBe(400);
    expect(badDeveloper.body.error.code).toBe('INVALID_DEVELOPER');

    const badAmenity = await createProperty(harness, admin.token, {
      amenityIds: [PROPERTY_FIXTURES.amenities.gatedCommunity, missingId],
    });
    expect(badAmenity.status).toBe(400);
    expect(badAmenity.body.error.code).toBe('INVALID_AMENITY');

    // Inactive property types cannot be used.
    harness.propertyRepository.propertyTypes[0]!.isActive = false;
    const inactiveType = await createProperty(harness, admin.token);
    harness.propertyRepository.propertyTypes[0]!.isActive = true;
    expect(inactiveType.status).toBe(400);
    expect(inactiveType.body.error.code).toBe('INVALID_PROPERTY_TYPE');
  });

  it('requires latitude and longitude to be provided or cleared together', async () => {
    const latitudeOnly = await createProperty(harness, admin.token, { longitude: undefined });
    expect(latitudeOnly.status).toBe(422);
    expect(latitudeOnly.body.error.details).toEqual(
      expect.arrayContaining([expect.objectContaining({ path: 'longitude' })]),
    );

    const longitudeOnly = await createProperty(harness, admin.token, { latitude: undefined });
    expect(longitudeOnly.status).toBe(422);

    const bothMissing = await createProperty(harness, admin.token, {
      latitude: undefined,
      longitude: undefined,
    });
    expect(bothMissing.status).toBe(201);
    expect(bothMissing.body.data.latitude).toBeNull();
    expect(bothMissing.body.data.longitude).toBeNull();

    const created = await createProperty(harness, admin.token);
    const id = created.body.data.id as string;

    const updateLatitudeOnly = await request(harness.app)
      .patch(`/api/v1/properties/${id}`)
      .set(bearer(admin.token))
      .send({ latitude: 17.4 });
    expect(updateLatitudeOnly.status).toBe(422);

    const clearOne = await request(harness.app)
      .patch(`/api/v1/properties/${id}`)
      .set(bearer(admin.token))
      .send({ latitude: null });
    expect(clearOne.status).toBe(422);

    const clearBoth = await request(harness.app)
      .patch(`/api/v1/properties/${id}`)
      .set(bearer(admin.token))
      .send({ latitude: null, longitude: null });
    expect(clearBoth.status).toBe(200);
    expect(clearBoth.body.data.latitude).toBeNull();
    expect(clearBoth.body.data.longitude).toBeNull();
  });

  it('updates scalar fields, relations, amenities and specifications', async () => {
    const created = await createProperty(harness, admin.token);
    const id = created.body.data.id as string;

    const response = await request(harness.app)
      .patch(`/api/v1/properties/${id}`)
      .set(bearer(admin.token))
      .send({
        title: 'Updated Apartment in Hyderabad',
        propertyTypeId: PROPERTY_FIXTURES.propertyTypes.apartments,
        locationId: PROPERTY_FIXTURES.locations.hyderabad,
        price: 8500000,
        developerId: null,
        reraNumber: null,
        isFeatured: true,
        amenityIds: [PROPERTY_FIXTURES.amenities.waterSupply],
        specifications: [{ name: 'Bedrooms', value: '3' }],
      });

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      title: 'Updated Apartment in Hyderabad',
      category: 'APARTMENTS',
      propertyType: { id: PROPERTY_FIXTURES.propertyTypes.apartments },
      location: { id: PROPERTY_FIXTURES.locations.hyderabad, name: 'Hyderabad' },
      price: 8500000,
      developerId: null,
      developer: null,
      reraNumber: null,
      isFeatured: true,
    });
    expect(response.body.data.amenities).toEqual([
      expect.objectContaining({ id: PROPERTY_FIXTURES.amenities.waterSupply }),
    ]);
    expect(response.body.data.specifications).toMatchObject([
      { name: 'Bedrooms', value: '3', sortOrder: 0 },
    ]);
    expect(harness.propertyRepository.auditLogs.map((log) => log.action)).toContain(
      'property.updated',
    );

    const empty = await request(harness.app)
      .patch(`/api/v1/properties/${id}`)
      .set(bearer(admin.token))
      .send({});
    expect(empty.status).toBe(422);
  });

  it('returns a managed property only to readers and the assigned agent', async () => {
    const created = await createProperty(harness, admin.token);
    const id = created.body.data.id as string;
    const agent = await createActor(harness, 'Ravi Agent', 'ravi@example.com', ['agent']);

    const adminRead = await request(harness.app)
      .get(`/api/v1/properties/id/${id}`)
      .set(bearer(admin.token));
    expect(adminRead.status).toBe(200);
    expect(adminRead.body.data.id).toBe(id);

    const userRead = await request(harness.app)
      .get(`/api/v1/properties/id/${id}`)
      .set(bearer(normalUser.token));
    expect(userRead.status).toBe(403);

    const unassignedAgent = await request(harness.app)
      .get(`/api/v1/properties/id/${id}`)
      .set(bearer(agent.token));
    expect(unassignedAgent.status).toBe(403);

    const assigned = await request(harness.app)
      .post(`/api/v1/properties/${id}/assign`)
      .set(bearer(admin.token))
      .send({ agentId: agent.id });
    expect(assigned.status).toBe(200);
    expect(assigned.body.data.assignedAgent).toEqual({ id: agent.id, name: 'Ravi Agent' });

    const assignedAgentRead = await request(harness.app)
      .get(`/api/v1/properties/id/${id}`)
      .set(bearer(agent.token));
    expect(assignedAgentRead.status).toBe(200);

    const anonymous = await request(harness.app).get(`/api/v1/properties/id/${id}`);
    expect(anonymous.status).toBe(401);

    const unknown = await request(harness.app)
      .get('/api/v1/properties/id/99999999-9999-4999-8999-999999999999')
      .set(bearer(admin.token));
    expect(unknown.status).toBe(404);
    expect(unknown.body.error.code).toBe('PROPERTY_NOT_FOUND');
  });
});

describe('properties: workflow, permissions and deletion', () => {
  let harness: Harness;
  let admin: Actor;
  let agent: Actor;
  let normalUser: Actor;

  beforeEach(async () => {
    harness = buildHarness();
    admin = await createActor(harness, 'Platform Admin', 'admin@example.com', ['super-admin']);
    agent = await createActor(harness, 'Ravi Agent', 'ravi@example.com', ['agent']);
    normalUser = await createActor(harness, 'Asha Rao', 'asha@example.com', ['user']);
  });

  it('runs the full workflow from draft to published to sold', async () => {
    const created = await createProperty(harness, admin.token, { listingType: 'SALE' });
    const id = created.body.data.id as string;

    const submitted = await request(harness.app)
      .post(`/api/v1/properties/${id}/submit`)
      .set(bearer(admin.token));
    expect(submitted.status).toBe(200);
    expect(submitted.body.data).toMatchObject({
      status: 'PENDING_APPROVAL',
      submittedAt: '2026-06-01T10:00:00.000Z',
    });

    const approved = await request(harness.app)
      .post(`/api/v1/properties/${id}/approve`)
      .set(bearer(admin.token));
    expect(approved.status).toBe(200);
    expect(approved.body.data).toMatchObject({
      status: 'APPROVED',
      approvedAt: '2026-06-01T10:00:00.000Z',
    });

    const published = await request(harness.app)
      .post(`/api/v1/properties/${id}/publish`)
      .set(bearer(admin.token));
    expect(published.status).toBe(200);
    expect(published.body.data).toMatchObject({
      status: 'PUBLISHED',
      publishedAt: '2026-06-01T10:00:00.000Z',
    });

    const sold = await request(harness.app)
      .post(`/api/v1/properties/${id}/status`)
      .set(bearer(admin.token))
      .send({ status: 'SOLD' });
    expect(sold.status).toBe(200);
    expect(sold.body.data).toMatchObject({
      status: 'SOLD',
      soldOrRentedAt: '2026-06-01T10:00:00.000Z',
    });

    const actions = harness.propertyRepository.auditLogs.map((log) => log.action);
    expect(actions).toEqual(
      expect.arrayContaining([
        'property.submitted',
        'property.approved',
        'property.published',
        'property.status_changed',
      ]),
    );

    // Invalid transitions are rejected.
    const approveAgain = await request(harness.app)
      .post(`/api/v1/properties/${id}/approve`)
      .set(bearer(admin.token));
    expect(approveAgain.status).toBe(409);
    expect(approveAgain.body.error.code).toBe('INVALID_STATUS_TRANSITION');

    const resubmit = await request(harness.app)
      .post(`/api/v1/properties/${id}/submit`)
      .set(bearer(admin.token));
    expect(resubmit.status).toBe(409);

    const publishAgain = await request(harness.app)
      .post(`/api/v1/properties/${id}/publish`)
      .set(bearer(admin.token));
    expect(publishAgain.status).toBe(409);
  });

  it('rejects with a reason and allows resubmission', async () => {
    const created = await createProperty(harness, admin.token);
    const id = created.body.data.id as string;

    await request(harness.app).post(`/api/v1/properties/${id}/submit`).set(bearer(admin.token));

    const withoutReason = await request(harness.app)
      .post(`/api/v1/properties/${id}/reject`)
      .set(bearer(admin.token))
      .send({});
    expect(withoutReason.status).toBe(422);

    const rejected = await request(harness.app)
      .post(`/api/v1/properties/${id}/reject`)
      .set(bearer(admin.token))
      .send({ reason: 'Missing layout plan approval document.' });
    expect(rejected.status).toBe(200);
    expect(rejected.body.data).toMatchObject({
      status: 'REJECTED',
      rejectionReason: 'Missing layout plan approval document.',
      rejectedAt: '2026-06-01T10:00:00.000Z',
    });

    const approvedAfterReject = await request(harness.app)
      .post(`/api/v1/properties/${id}/approve`)
      .set(bearer(admin.token));
    expect(approvedAfterReject.status).toBe(409);

    const resubmitted = await request(harness.app)
      .post(`/api/v1/properties/${id}/submit`)
      .set(bearer(admin.token));
    expect(resubmitted.status).toBe(200);
    expect(resubmitted.body.data).toMatchObject({
      status: 'PENDING_APPROVAL',
      rejectionReason: null,
      rejectedAt: null,
    });
  });

  it('enforces workflow permissions and agent assignment rules', async () => {
    const created = await createProperty(harness, admin.token);
    const id = created.body.data.id as string;

    // Normal users have no property workflow permissions.
    const userSubmit = await request(harness.app)
      .post(`/api/v1/properties/${id}/submit`)
      .set(bearer(normalUser.token));
    expect(userSubmit.status).toBe(403);

    // An agent cannot submit an unassigned property.
    const agentSubmitUnassigned = await request(harness.app)
      .post(`/api/v1/properties/${id}/submit`)
      .set(bearer(agent.token));
    expect(agentSubmitUnassigned.status).toBe(403);

    // Only users with the agent role can be assigned.
    const assignUser = await request(harness.app)
      .post(`/api/v1/properties/${id}/assign`)
      .set(bearer(admin.token))
      .send({ agentId: normalUser.id });
    expect(assignUser.status).toBe(400);
    expect(assignUser.body.error.code).toBe('INVALID_AGENT');

    const assignAgent = await request(harness.app)
      .post(`/api/v1/properties/${id}/assign`)
      .set(bearer(admin.token))
      .send({ agentId: agent.id });
    expect(assignAgent.status).toBe(200);
    expect(assignAgent.body.data.assignedAgent).toEqual({ id: agent.id, name: 'Ravi Agent' });

    // The assigned agent can edit and submit, but cannot approve, publish or feature.
    const agentEdit = await request(harness.app)
      .patch(`/api/v1/properties/${id}`)
      .set(bearer(agent.token))
      .send({ price: 4700000 });
    expect(agentEdit.status).toBe(200);
    expect(agentEdit.body.data.price).toBe(4700000);

    const agentFeature = await request(harness.app)
      .patch(`/api/v1/properties/${id}`)
      .set(bearer(agent.token))
      .send({ isFeatured: true });
    expect(agentFeature.status).toBe(403);

    const agentSubmit = await request(harness.app)
      .post(`/api/v1/properties/${id}/submit`)
      .set(bearer(agent.token));
    expect(agentSubmit.status).toBe(200);

    const agentApprove = await request(harness.app)
      .post(`/api/v1/properties/${id}/approve`)
      .set(bearer(agent.token));
    expect(agentApprove.status).toBe(403);

    const agentPublish = await request(harness.app)
      .post(`/api/v1/properties/${id}/publish`)
      .set(bearer(agent.token));
    expect(agentPublish.status).toBe(403);

    // After publish, the assigned agent can no longer edit.
    await request(harness.app).post(`/api/v1/properties/${id}/approve`).set(bearer(admin.token));
    await request(harness.app).post(`/api/v1/properties/${id}/publish`).set(bearer(admin.token));

    const agentEditPublished = await request(harness.app)
      .patch(`/api/v1/properties/${id}`)
      .set(bearer(agent.token))
      .send({ price: 4800000 });
    expect(agentEditPublished.status).toBe(409);
    expect(agentEditPublished.body.error.code).toBe('INVALID_STATUS_TRANSITION');

    // Unassigning works and removes agent access.
    const unassigned = await request(harness.app)
      .post(`/api/v1/properties/${id}/assign`)
      .set(bearer(admin.token))
      .send({ agentId: null });
    expect(unassigned.status).toBe(200);
    expect(unassigned.body.data.assignedAgent).toBeNull();

    const agentEditAfterUnassign = await request(harness.app)
      .patch(`/api/v1/properties/${id}`)
      .set(bearer(agent.token))
      .send({ price: 4900000 });
    expect(agentEditAfterUnassign.status).toBe(403);
  });

  it('soft deletes draft properties and hides them from every read path', async () => {
    const created = await createProperty(harness, admin.token);
    const id = created.body.data.id as string;
    const slug = created.body.data.slug as string;

    const forbiddenDelete = await request(harness.app)
      .delete(`/api/v1/properties/${id}`)
      .set(bearer(normalUser.token));
    expect(forbiddenDelete.status).toBe(403);

    const deleted = await request(harness.app)
      .delete(`/api/v1/properties/${id}`)
      .set(bearer(admin.token));
    expect(deleted.status).toBe(200);
    expect(deleted.body.data).toEqual({ deleted: true });

    const managed = await request(harness.app)
      .get(`/api/v1/properties/id/${id}`)
      .set(bearer(admin.token));
    expect(managed.status).toBe(404);

    const bySlug = await request(harness.app).get(`/api/v1/properties/${slug}`);
    expect(bySlug.status).toBe(404);

    // Published properties must be archived before deletion.
    const second = await createProperty(harness, admin.token, {
      title: 'Published Plot In Shadnagar',
    });
    const secondId = second.body.data.id as string;
    await publishProperty(harness, admin.token, secondId);

    const deletePublished = await request(harness.app)
      .delete(`/api/v1/properties/${secondId}`)
      .set(bearer(admin.token));
    expect(deletePublished.status).toBe(409);
    expect(deletePublished.body.error.code).toBe('INVALID_STATUS_TRANSITION');

    const archived = await request(harness.app)
      .post(`/api/v1/properties/${secondId}/status`)
      .set(bearer(admin.token))
      .send({ status: 'ARCHIVED' });
    expect(archived.status).toBe(200);
    expect(archived.body.data.status).toBe('ARCHIVED');

    const deleteArchived = await request(harness.app)
      .delete(`/api/v1/properties/${secondId}`)
      .set(bearer(admin.token));
    expect(deleteArchived.status).toBe(200);
  });

  it('rejects status changes that do not follow the workflow', async () => {
    const created = await createProperty(harness, admin.token);
    const id = created.body.data.id as string;

    const soldFromDraft = await request(harness.app)
      .post(`/api/v1/properties/${id}/status`)
      .set(bearer(admin.token))
      .send({ status: 'SOLD' });
    expect(soldFromDraft.status).toBe(409);

    const publishDraft = await request(harness.app)
      .post(`/api/v1/properties/${id}/publish`)
      .set(bearer(admin.token));
    expect(publishDraft.status).toBe(409);

    const archiveDraft = await request(harness.app)
      .post(`/api/v1/properties/${id}/status`)
      .set(bearer(admin.token))
      .send({ status: 'ARCHIVED' });
    expect(archiveDraft.status).toBe(409);

    const badStatus = await request(harness.app)
      .post(`/api/v1/properties/${id}/status`)
      .set(bearer(admin.token))
      .send({ status: 'PUBLISHED' });
    expect(badStatus.status).toBe(422);
  });
});

describe('properties: public listing, filters and detail', () => {
  let harness: Harness;
  let admin: Actor;

  beforeEach(async () => {
    harness = buildHarness();
    admin = await createActor(harness, 'Platform Admin', 'admin@example.com', ['super-admin']);
  });

  it('lists only published properties with pagination metadata', async () => {
    const first = await createProperty(harness, admin.token, {
      title: 'Published Open Plot One',
      price: 3000000,
    });
    await publishProperty(harness, admin.token, first.body.data.id as string);
    await createProperty(harness, admin.token, { title: 'Draft Open Plot Two' });

    const response = await request(harness.app).get('/api/v1/properties');

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0]).toMatchObject({
      title: 'Published Open Plot One',
      status: 'PUBLISHED',
      primaryImage: null,
    });
    expect(response.body.meta.pagination).toEqual({
      page: 1,
      limit: 12,
      total: 1,
      totalPages: 1,
      hasNextPage: false,
      hasPreviousPage: false,
    });
  });

  it('filters, searches, sorts and paginates published properties', async () => {
    const low = await createProperty(harness, admin.token, {
      title: 'Affordable Plot in Shadnagar',
      price: 2500000,
      area: 150,
      facing: 'EAST',
    });
    const high = await createProperty(harness, admin.token, {
      title: 'Premium Apartment in Hyderabad',
      propertyTypeId: PROPERTY_FIXTURES.propertyTypes.apartments,
      locationId: PROPERTY_FIXTURES.locations.hyderabad,
      price: 9500000,
      area: 1200,
      areaUnit: 'SQ_FT',
      facing: 'WEST',
      address: 'Gachibowli Main Road, Hyderabad, Telangana',
      amenityIds: [],
    });

    await publishProperty(harness, admin.token, low.body.data.id as string);
    await publishProperty(harness, admin.token, high.body.data.id as string);

    const byCategory = await request(harness.app).get('/api/v1/properties?category=APARTMENTS');
    expect(byCategory.status).toBe(200);
    expect(byCategory.body.data).toHaveLength(1);
    expect(byCategory.body.data[0].title).toBe('Premium Apartment in Hyderabad');

    const bySearch = await request(harness.app).get('/api/v1/properties?q=shadnagar');
    expect(bySearch.body.data).toHaveLength(1);
    expect(bySearch.body.data[0].title).toBe('Affordable Plot in Shadnagar');

    const byPrice = await request(harness.app).get(
      '/api/v1/properties?minPrice=2000000&maxPrice=5000000',
    );
    expect(byPrice.body.data).toHaveLength(1);
    expect(byPrice.body.data[0].price).toBe(2500000);

    const byFacing = await request(harness.app).get('/api/v1/properties?facing=WEST');
    expect(byFacing.body.data).toHaveLength(1);
    expect(byFacing.body.data[0].title).toBe('Premium Apartment in Hyderabad');

    const sorted = await request(harness.app).get('/api/v1/properties?sort=price_asc');
    expect(sorted.body.data.map((item: { price: number }) => item.price)).toEqual([
      2500000, 9500000,
    ]);

    const pageOne = await request(harness.app).get('/api/v1/properties?limit=1&sort=price_asc');
    expect(pageOne.body.data).toHaveLength(1);
    expect(pageOne.body.meta.pagination).toEqual({
      page: 1,
      limit: 1,
      total: 2,
      totalPages: 2,
      hasNextPage: true,
      hasPreviousPage: false,
    });

    const pageTwo = await request(harness.app).get(
      '/api/v1/properties?limit=1&page=2&sort=price_asc',
    );
    expect(pageTwo.body.data[0].price).toBe(9500000);
    expect(pageTwo.body.meta.pagination).toMatchObject({
      page: 2,
      hasNextPage: false,
      hasPreviousPage: true,
    });

    const invalidRange = await request(harness.app).get(
      '/api/v1/properties?minPrice=9000000&maxPrice=100',
    );
    expect(invalidRange.status).toBe(422);
    expect(invalidRange.body.error.code).toBe('VALIDATION_ERROR');

    const badSort = await request(harness.app).get('/api/v1/properties?sort=random');
    expect(badSort.status).toBe(422);
  });

  it('returns featured and latest published properties', async () => {
    const featured = await createProperty(harness, admin.token, {
      title: 'Featured Plot In Kadthal',
      price: 5200000,
    });
    const featuredId = featured.body.data.id as string;
    await publishProperty(harness, admin.token, featuredId);

    const highlight = await request(harness.app)
      .patch(`/api/v1/properties/${featuredId}`)
      .set(bearer(admin.token))
      .send({ isFeatured: true });
    expect(highlight.status).toBe(200);
    expect(highlight.body.data.isFeatured).toBe(true);

    const regular = await createProperty(harness, admin.token, {
      title: 'Regular Plot In Shadnagar',
    });
    const regularId = regular.body.data.id as string;
    const unpublished = await createProperty(harness, admin.token, {
      title: 'Draft Featured Plot',
    });
    await request(harness.app)
      .patch(`/api/v1/properties/${unpublished.body.data.id}`)
      .set(bearer(admin.token))
      .send({ isFeatured: true });
    await publishProperty(harness, admin.token, regularId);

    const featuredList = await request(harness.app).get('/api/v1/properties/featured');
    expect(featuredList.status).toBe(200);
    expect(featuredList.body.data).toHaveLength(1);
    expect(featuredList.body.data[0].slug).toBe('featured-plot-in-kadthal');

    const latestList = await request(harness.app).get('/api/v1/properties/latest?limit=2');
    expect(latestList.status).toBe(200);
    expect(latestList.body.data).toHaveLength(2);
    expect(latestList.body.data.every((item: { status: string }) => item.status === 'PUBLISHED')).toBe(
      true,
    );

    const filteredFeatured = await request(harness.app).get(
      '/api/v1/properties?featured=true',
    );
    expect(filteredFeatured.body.data).toHaveLength(1);
    expect(filteredFeatured.body.meta.pagination.total).toBe(1);
  });

  it('serves published detail by slug and hides drafts', async () => {
    const created = await createProperty(harness, admin.token);
    const id = created.body.data.id as string;
    const slug = created.body.data.slug as string;

    const draftDetail = await request(harness.app).get(`/api/v1/properties/${slug}`);
    expect(draftDetail.status).toBe(404);
    expect(draftDetail.body.error.code).toBe('PROPERTY_NOT_FOUND');

    await publishProperty(harness, admin.token, id);

    const detail = await request(harness.app).get(`/api/v1/properties/${slug}`);
    expect(detail.status).toBe(200);
    expect(detail.body.data).toMatchObject({
      slug,
      status: 'PUBLISHED',
      description: expect.stringContaining('DTCP approved'),
      approvalType: 'DTCP',
      amenities: expect.arrayContaining([
        expect.objectContaining({ slug: 'gated-community' }),
      ]),
      specifications: expect.arrayContaining([
        expect.objectContaining({ name: 'Plot dimensions', value: '30 x 50 ft' }),
      ]),
    });
    expect(detail.body.data.publishedAt).toBe('2026-06-01T10:00:00.000Z');

    const unknown = await request(harness.app).get('/api/v1/properties/does-not-exist');
    expect(unknown.status).toBe(404);
  });
});
