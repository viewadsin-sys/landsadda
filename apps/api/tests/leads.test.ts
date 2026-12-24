import bcrypt from 'bcryptjs';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { createAuthService } from '../src/modules/auth/auth.service';
import type { AuthService } from '../src/modules/auth/auth.types';
import { createEnquiryService } from '../src/modules/leads/enquiries.service';
import { createLeadService } from '../src/modules/leads/leads.service';
import { createNotificationService } from '../src/modules/notifications/notifications.service';
import { createPropertyService } from '../src/modules/properties/properties.service';
import type { PropertyService } from '../src/modules/properties/properties.types';
import { createViewService } from '../src/modules/views/views.service';
import {
  createInMemoryAuthRepository,
  type InMemoryAuthRepository,
} from './helpers/inMemoryAuthRepository';
import {
  createInMemoryLeadsRepositories,
  type InMemoryLeadsRepositories,
} from './helpers/inMemoryLeadsRepository';
import {
  createInMemoryNotificationRepository,
  createInMemoryNotificationStore,
  type InMemoryNotificationRepository,
  type InMemoryNotificationStore,
} from './helpers/inMemoryNotifications';
import {
  createInMemoryPropertyRepository,
  PROPERTY_FIXTURES,
  type InMemoryPropertyRepository,
} from './helpers/inMemoryPropertyRepository';
import {
  createInMemoryViewRepository,
  type InMemoryViewRepository,
} from './helpers/inMemoryViewRepository';

const ACCESS_SECRET = 'unit-test-access-secret-that-is-at-least-32-characters';
const REFRESH_SECRET = 'unit-test-refresh-secret-that-is-at-least-32-characters';
const PASSWORD = 'Str0ngPassw0rd!';
const UNKNOWN_ID = '99999999-9999-4999-8999-999999999999';

interface Actor {
  id: string;
  token: string;
}

interface Harness {
  app: ReturnType<typeof createApp>;
  authRepository: InMemoryAuthRepository;
  propertyRepository: InMemoryPropertyRepository;
  leads: InMemoryLeadsRepositories;
  notificationStore: InMemoryNotificationStore;
  notificationRepository: InMemoryNotificationRepository;
  viewRepository: InMemoryViewRepository;
  authService: AuthService;
  propertyService: PropertyService;
  clock: { now: Date };
}

function buildHarness(): Harness {
  const authRepository = createInMemoryAuthRepository();
  const clock = { now: new Date('2026-06-01T10:00:00.000Z') };
  const now = () => new Date(clock.now);
  const authService = createAuthService({
    repository: authRepository,
    accessSecret: ACCESS_SECRET,
    refreshSecret: REFRESH_SECRET,
    accessTtlSeconds: 900,
    refreshTtlDays: 30,
    bcryptRounds: 4,
    now,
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
  const propertyService = createPropertyService({ repository: propertyRepository, now });
  const notificationStore = createInMemoryNotificationStore(now);
  const leads = createInMemoryLeadsRepositories({
    propertyRepository,
    authRepository,
    notificationStore,
    now,
  });
  const enquiryService = createEnquiryService({
    repository: leads.enquiryRepository,
    propertyRepository,
    duplicateWindowMinutes: 10,
    now,
  });
  const leadService = createLeadService({ repository: leads.leadRepository, now });
  const viewRepository = createInMemoryViewRepository(propertyRepository);
  const viewService = createViewService({ repository: viewRepository, propertyRepository, now });
  const notificationRepository = createInMemoryNotificationRepository(notificationStore);
  const notificationService = createNotificationService({
    repository: notificationRepository,
    now,
  });
  const app = createApp({
    authService,
    propertyService,
    enquiryService,
    leadService,
    viewService,
    notificationService,
  });

  return {
    app,
    authRepository,
    propertyRepository,
    leads,
    notificationStore,
    notificationRepository,
    viewRepository,
    authService,
    propertyService,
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

function advance(harness: Harness, ms: number): void {
  harness.clock.now = new Date(harness.clock.now.getTime() + ms);
}

async function createPublishedProperty(
  harness: Harness,
  token: string,
  title = 'Gated Villa Plot in Shadnagar',
): Promise<string> {
  const created = await request(harness.app)
    .post('/api/v1/properties')
    .set(bearer(token))
    .send({
      title,
      description:
        'A 300 square yard DTCP approved villa plot in a gated layout with blacktop roads and clear title.',
      propertyTypeId: PROPERTY_FIXTURES.propertyTypes.openPlots,
      listingType: 'SALE',
      price: 4500000,
      area: 300,
      areaUnit: 'SQ_YARD',
      locationId: PROPERTY_FIXTURES.locations.shadnagar,
      address: 'Survey 45, Kadthal Road, Shadnagar, Telangana',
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

function enquiryPayload(
  propertyId: string | null,
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    name: 'Asha Buyer',
    phone: '98765 43210',
    email: 'Asha.Buyer@Example.com',
    message: 'Please share the price, approvals and site visit details for this property.',
    ...(propertyId ? { propertyId } : {}),
    source: 'PROPERTY_PAGE',
    ...overrides,
  };
}

function postEnquiry(harness: Harness, payload: Record<string, unknown>, token?: string) {
  const req = request(harness.app).post('/api/v1/enquiries');
  if (token) req.set(bearer(token));
  return req.send(payload);
}

describe('enquiries: public form', () => {
  let harness: Harness;
  let admin: Actor;
  let user: Actor;
  let agent: Actor;
  let propertyId: string;

  beforeEach(async () => {
    harness = buildHarness();
    admin = await createActor(harness, 'Platform Admin', 'admin@example.com', ['admin']);
    user = await createActor(harness, 'Asha User', 'asha@example.com', ['user']);
    agent = await createActor(harness, 'Ravi Agent', 'agent@example.com', ['agent']);
    propertyId = await createPublishedProperty(harness, admin.token);
  });

  it('creates an enquiry with a lead, stores spam metadata and notifies lead readers', async () => {
    const created = await postEnquiry(harness, enquiryPayload(propertyId), user.token);
    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({
      propertyId,
      source: 'PROPERTY_PAGE',
      status: 'NEW',
      name: 'Asha Buyer',
      email: 'asha.buyer@example.com',
      phone: '9876543210',
      message: 'Please share the price, approvals and site visit details for this property.',
    });
    expect(created.body.data.id).toBeTruthy();
    expect(created.body.data.leadId).toBeTruthy();
    expect(created.body.data.createdAt).toBe('2026-06-01T10:00:00.000Z');

    expect(harness.leads.enquiries).toHaveLength(1);
    expect(harness.leads.enquiries[0]).toMatchObject({
      userId: user.id,
      ipHash: expect.stringMatching(/^[a-f0-9]{64}$/),
      source: 'PROPERTY_PAGE',
    });
    expect(harness.leads.leads).toHaveLength(1);
    expect(harness.leads.leads[0]).toMatchObject({
      enquiryId: created.body.data.id,
      propertyId,
      status: 'NEW',
      priority: 'MEDIUM',
      assignedAgentId: null,
    });

    // Admin holds leads.read. The agent and the visitor do not get this alert.
    expect(harness.notificationStore.records).toHaveLength(1);
    expect(harness.notificationStore.records[0]).toMatchObject({
      userId: admin.id,
      type: 'ENQUIRY_RECEIVED',
      title: 'New enquiry received',
      data: {
        enquiryId: created.body.data.id,
        leadId: created.body.data.leadId,
        propertyId,
      },
    });

    expect(harness.leads.auditLogs.map((log) => log.action)).toEqual(['enquiry.created']);
    expect(harness.leads.auditLogs[0]).toMatchObject({
      userId: user.id,
      entityType: 'enquiry',
      entityId: created.body.data.id,
      newValues: { propertyId, source: 'PROPERTY_PAGE' },
    });
  });

  it('blocks honeypot spam, duplicate enquiries and unpublished properties', async () => {
    const spam = await postEnquiry(
      harness,
      enquiryPayload(propertyId, { website: 'https://spam.example.com' }),
    );
    expect(spam.status).toBe(400);
    expect(spam.body.error.code).toBe('SPAM_DETECTED');
    expect(harness.leads.enquiries).toHaveLength(0);

    const draft = await request(harness.app)
      .post('/api/v1/properties')
      .set(bearer(admin.token))
      .send({
        title: 'Draft Plot in Shadnagar',
        description:
          'A 300 square yard DTCP approved villa plot in a gated layout with clear title.',
        propertyTypeId: PROPERTY_FIXTURES.propertyTypes.openPlots,
        listingType: 'SALE',
        price: 3500000,
        area: 300,
        areaUnit: 'SQ_YARD',
        locationId: PROPERTY_FIXTURES.locations.shadnagar,
        address: 'Survey 12, Shadnagar, Telangana',
      });
    expect(draft.status).toBe(201);

    const onDraft = await postEnquiry(harness, enquiryPayload(draft.body.data.id));
    expect(onDraft.status).toBe(404);
    expect(onDraft.body.error.code).toBe('PROPERTY_NOT_FOUND');

    const unknownProperty = await postEnquiry(harness, enquiryPayload(UNKNOWN_ID));
    expect(unknownProperty.status).toBe(404);
    expect(unknownProperty.body.error.code).toBe('PROPERTY_NOT_FOUND');

    const first = await postEnquiry(harness, enquiryPayload(propertyId));
    expect(first.status).toBe(201);

    const duplicate = await postEnquiry(
      harness,
      enquiryPayload(propertyId, { email: 'ASHA.BUYER@example.com' }),
    );
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe('DUPLICATE_ENQUIRY');

    // A different contact can enquire about the same property at the same time.
    const anotherContact = await postEnquiry(
      harness,
      enquiryPayload(propertyId, { email: 'vikram@example.com', phone: '91234 56789' }),
    );
    expect(anotherContact.status).toBe(201);

    // Once the duplicate window has passed, the first contact can enquire again.
    advance(harness, 11 * 60 * 1000);
    const afterWindow = await postEnquiry(harness, enquiryPayload(propertyId));
    expect(afterWindow.status).toBe(201);

    const invalid = await postEnquiry(
      harness,
      enquiryPayload(propertyId, { email: 'not-an-email', message: 'Too short' }),
    );
    expect(invalid.status).toBe(422);
    expect(invalid.body.error.code).toBe('VALIDATION_ERROR');

    const badReference = await request(harness.app).get('/api/v1/enquiries');
    expect(badReference.status).toBe(404);
  });

  it('accepts a contact-page enquiry without a property and rejects a bad token', async () => {
    advance(harness, 1000);
    const contact = await postEnquiry(
      harness,
      {
        name: 'Vikram Buyer',
        phone: '9123456789',
        email: 'vikram@example.com',
        message: 'I want to speak to an advisor about open plots near Hyderabad.',
        source: 'CONTACT_PAGE',
      },
    );
    expect(contact.status).toBe(201);
    expect(contact.body.data).toMatchObject({ propertyId: null, source: 'CONTACT_PAGE' });
    expect(harness.leads.leads[0]).toMatchObject({ propertyId: null });

    const badToken = await postEnquiry(harness, enquiryPayload(propertyId), 'not-a-real-token');
    expect(badToken.status).toBe(401);
  });
});

describe('enquiries and leads: admin and agent workflow', () => {
  let harness: Harness;
  let admin: Actor;
  let user: Actor;
  let otherUser: Actor;
  let agent: Actor;
  let otherAgent: Actor;
  let firstPropertyId: string;
  let secondPropertyId: string;

  beforeEach(async () => {
    harness = buildHarness();
    admin = await createActor(harness, 'Platform Admin', 'admin@example.com', ['admin']);
    user = await createActor(harness, 'Asha User', 'asha@example.com', ['user']);
    otherUser = await createActor(harness, 'Vikram User', 'vikram@example.com', ['user']);
    agent = await createActor(harness, 'Ravi Agent', 'ravi.agent@example.com', ['agent']);
    otherAgent = await createActor(harness, 'Neha Agent', 'neha.agent@example.com', ['agent']);
    firstPropertyId = await createPublishedProperty(
      harness,
      admin.token,
      'Gated Villa Plot in Shadnagar',
    );
    secondPropertyId = await createPublishedProperty(
      harness,
      admin.token,
      'Premium Open Plot in Kadthal',
    );
  });

  async function submitEnquiry(
    propertyId: string | null,
    token?: string,
    overrides: Record<string, unknown> = {},
  ): Promise<{ id: string; leadId: string }> {
    advance(harness, 1000);
    const response = await postEnquiry(harness, enquiryPayload(propertyId, overrides), token);
    expect(response.status).toBe(201);
    return { id: response.body.data.id, leadId: response.body.data.leadId };
  }

  it('lists the visitor own enquiries and the admin enquiry queue with filters', async () => {
    const first = await submitEnquiry(firstPropertyId, user.token);
    await submitEnquiry(null, user.token, {
      source: 'CONTACT_PAGE',
      message: 'Please call me back about your upcoming plotted projects in Telangana.',
    });
    const other = await submitEnquiry(secondPropertyId, otherUser.token, {
      name: 'Vikram Buyer',
      email: 'vikram@example.com',
      phone: '9123456789',
    });

    const own = await request(harness.app)
      .get('/api/v1/users/me/enquiries?page=1&limit=10')
      .set(bearer(user.token));
    expect(own.status).toBe(200);
    expect(own.body.data).toHaveLength(2);
    expect(own.body.data[0].propertyId).toBeNull();
    expect(own.body.data[1]).toMatchObject({
      id: first.id,
      propertyId: firstPropertyId,
      property: { id: firstPropertyId, title: 'Gated Villa Plot in Shadnagar' },
      lead: { id: first.leadId, status: 'NEW', priority: 'MEDIUM', assignedAgent: null },
    });
    expect(own.body.meta.pagination).toMatchObject({ page: 1, limit: 10, total: 2 });
    expect(JSON.stringify(own.body.data)).not.toContain('ipHash');

    const anonymous = await request(harness.app).get('/api/v1/users/me/enquiries');
    expect(anonymous.status).toBe(401);

    const otherOwn = await request(harness.app)
      .get('/api/v1/users/me/enquiries')
      .set(bearer(otherUser.token));
    expect(otherOwn.body.data).toHaveLength(1);
    expect(otherOwn.body.data[0].id).toBe(other.id);

    const all = await request(harness.app)
      .get('/api/v1/admin/enquiries')
      .set(bearer(admin.token));
    expect(all.status).toBe(200);
    expect(all.body.data).toHaveLength(3);
    expect(all.body.meta.pagination).toMatchObject({ page: 1, limit: 20, total: 3 });

    const contactOnly = await request(harness.app)
      .get('/api/v1/admin/enquiries?source=CONTACT_PAGE')
      .set(bearer(admin.token));
    expect(contactOnly.body.data).toHaveLength(1);
    expect(contactOnly.body.data[0].source).toBe('CONTACT_PAGE');

    const byProperty = await request(harness.app)
      .get(`/api/v1/admin/enquiries?propertyId=${secondPropertyId}`)
      .set(bearer(admin.token));
    expect(byProperty.body.data.map((item: { id: string }) => item.id)).toEqual([other.id]);

    const search = await request(harness.app)
      .get('/api/v1/admin/enquiries?q=vikram kadthal')
      .set(bearer(admin.token));
    expect(search.body.data.map((item: { id: string }) => item.id)).toEqual([other.id]);

    const paged = await request(harness.app)
      .get('/api/v1/admin/enquiries?page=2&limit=2')
      .set(bearer(admin.token));
    expect(paged.body.data).toHaveLength(1);
    expect(paged.body.meta.pagination).toMatchObject({
      page: 2,
      total: 3,
      totalPages: 2,
      hasNextPage: false,
      hasPreviousPage: true,
    });

    const badRange = await request(harness.app)
      .get('/api/v1/admin/enquiries?from=2026-06-02&to=2026-06-01')
      .set(bearer(admin.token));
    expect(badRange.status).toBe(422);

    const detail = await request(harness.app)
      .get(`/api/v1/admin/enquiries/${first.id}`)
      .set(bearer(admin.token));
    expect(detail.status).toBe(200);
    expect(detail.body.data).toMatchObject({
      id: first.id,
      userId: user.id,
      user: { id: user.id, name: 'Asha User', email: 'asha@example.com' },
      property: { id: firstPropertyId },
      lead: {
        id: first.leadId,
        enquiryId: first.id,
        status: 'NEW',
        priority: 'MEDIUM',
        activities: [],
      },
    });

    const unknown = await request(harness.app)
      .get(`/api/v1/admin/enquiries/${UNKNOWN_ID}`)
      .set(bearer(admin.token));
    expect(unknown.status).toBe(404);
    expect(unknown.body.error.code).toBe('ENQUIRY_NOT_FOUND');

    const userList = await request(harness.app)
      .get('/api/v1/admin/enquiries')
      .set(bearer(user.token));
    expect(userList.status).toBe(403);
    const agentList = await request(harness.app)
      .get('/api/v1/admin/enquiries')
      .set(bearer(agent.token));
    expect(agentList.status).toBe(403);
    const anonymousList = await request(harness.app).get('/api/v1/admin/enquiries');
    expect(anonymousList.status).toBe(401);
  });

  it('assigns leads to active agents, notifies them and records assignment history', async () => {
    const first = await submitEnquiry(firstPropertyId);
    const second = await submitEnquiry(secondPropertyId, otherUser.token, {
      email: 'vikram@example.com',
      phone: '9123456789',
      name: 'Vikram Buyer',
    });

    const assigned = await request(harness.app)
      .post(`/api/v1/admin/enquiries/${first.id}/assign`)
      .set(bearer(admin.token))
      .send({ agentId: agent.id, priority: 'HIGH' });
    expect(assigned.status).toBe(200);
    expect(assigned.body.data).toMatchObject({
      enquiryId: first.id,
      status: 'NEW',
      priority: 'HIGH',
      assignedAgent: { id: agent.id, name: 'Ravi Agent', email: 'ravi.agent@example.com' },
      assignedBy: { id: admin.id, name: 'Platform Admin' },
      assignedAt: '2026-06-01T10:00:02.000Z',
      convertedAt: null,
      closedAt: null,
    });
    expect(assigned.body.data.activities[0]).toMatchObject({
      type: 'ASSIGNMENT',
      note: 'Assigned to Ravi Agent',
      actor: { id: admin.id },
    });
    expect(
      harness.notificationStore.records.find((record) => record.type === 'ENQUIRY_ASSIGNED'),
    ).toMatchObject({
      userId: agent.id,
      title: 'New lead assigned to you',
      data: { leadId: first.leadId, enquiryId: first.id, propertyId: firstPropertyId },
    });

    // Assigning without a priority keeps the stored priority.
    const reassigned = await request(harness.app)
      .post(`/api/v1/admin/enquiries/${first.id}/assign`)
      .set(bearer(admin.token))
      .send({ agentId: otherAgent.id });
    expect(reassigned.status).toBe(200);
    expect(reassigned.body.data).toMatchObject({
      priority: 'HIGH',
      assignedAgent: { id: otherAgent.id },
      assignedBy: { id: admin.id },
    });

    const unassigned = await request(harness.app)
      .post(`/api/v1/admin/enquiries/${first.id}/assign`)
      .set(bearer(admin.token))
      .send({ agentId: null });
    expect(unassigned.status).toBe(200);
    expect(unassigned.body.data.assignedAgent).toBeNull();
    expect(unassigned.body.data.assignedAt).toBeNull();
    expect(unassigned.body.data.activities[0]).toMatchObject({
      type: 'ASSIGNMENT',
      note: 'Lead unassigned',
    });

    // A non-agent account cannot be assigned.
    const toUser = await request(harness.app)
      .post(`/api/v1/admin/enquiries/${second.id}/assign`)
      .set(bearer(admin.token))
      .send({ agentId: user.id });
    expect(toUser.status).toBe(400);
    expect(toUser.body.error.code).toBe('INVALID_AGENT');

    harness.authRepository.setUserStatus(agent.id, 'SUSPENDED');
    const toSuspended = await request(harness.app)
      .post(`/api/v1/admin/enquiries/${second.id}/assign`)
      .set(bearer(admin.token))
      .send({ agentId: agent.id });
    expect(toSuspended.status).toBe(400);
    expect(toSuspended.body.error.code).toBe('INVALID_AGENT');
    harness.authRepository.setUserStatus(agent.id, 'ACTIVE');

    const unknownEnquiry = await request(harness.app)
      .post(`/api/v1/admin/enquiries/${UNKNOWN_ID}/assign`)
      .set(bearer(admin.token))
      .send({ agentId: agent.id });
    expect(unknownEnquiry.status).toBe(404);
    expect(unknownEnquiry.body.error.code).toBe('ENQUIRY_NOT_FOUND');

    const missingAgent = await request(harness.app)
      .post(`/api/v1/admin/enquiries/${second.id}/assign`)
      .set(bearer(admin.token))
      .send({ agentId: UNKNOWN_ID });
    expect(missingAgent.status).toBe(400);
    expect(missingAgent.body.error.code).toBe('INVALID_AGENT');

    for (const token of [user.token, agent.token]) {
      const forbidden = await request(harness.app)
        .post(`/api/v1/admin/enquiries/${second.id}/assign`)
        .set(bearer(token))
        .send({ agentId: agent.id });
      expect(forbidden.status).toBe(403);
    }

    const invalidBody = await request(harness.app)
      .post(`/api/v1/admin/enquiries/${second.id}/assign`)
      .set(bearer(admin.token))
      .send({ agentId: 'not-a-uuid' });
    expect(invalidBody.status).toBe(422);

    expect(
      harness.leads.auditLogs.filter((log) => log.action === 'lead.assigned'),
    ).toHaveLength(3);
  });

  it('lists admin and agent leads with filters, ownership scope and pagination', async () => {
    const first = await submitEnquiry(firstPropertyId);
    const second = await submitEnquiry(secondPropertyId, otherUser.token, {
      name: 'Vikram Buyer',
      email: 'vikram@example.com',
      phone: '9123456789',
    });
    advance(harness, 1000);
    const third = await submitEnquiry(firstPropertyId, otherUser.token, {
      name: 'Vikram Buyer',
      email: 'vikram@example.com',
      phone: '9123456789',
      message: 'Another question about the corner plot and the park facing units.',
    });

    for (const [enquiry, body] of [
      [first, { agentId: agent.id, priority: 'HIGH' }],
      [second, { agentId: agent.id }],
    ] as const) {
      advance(harness, 1000);
      const assigned = await request(harness.app)
        .post(`/api/v1/admin/enquiries/${enquiry.id}/assign`)
        .set(bearer(admin.token))
        .send(body);
      expect(assigned.status).toBe(200);
    }

    const adminAll = await request(harness.app)
      .get('/api/v1/admin/leads')
      .set(bearer(admin.token));
    expect(adminAll.status).toBe(200);
    expect(adminAll.body.data).toHaveLength(3);
    expect(adminAll.body.meta.pagination).toMatchObject({ page: 1, limit: 20, total: 3 });
    const leadForThird = adminAll.body.data.find(
      (lead: { enquiryId: string }) => lead.enquiryId === third.id,
    );
    expect(leadForThird).toMatchObject({
      status: 'NEW',
      priority: 'MEDIUM',
      assignedAgent: null,
      property: { id: firstPropertyId },
    });

    const unassigned = await request(harness.app)
      .get('/api/v1/admin/leads?unassigned=true')
      .set(bearer(admin.token));
    expect(unassigned.body.data.map((lead: { enquiryId: string }) => lead.enquiryId)).toEqual([
      third.id,
    ]);

    const byAgent = await request(harness.app)
      .get(`/api/v1/admin/leads?assignedAgentId=${agent.id}`)
      .set(bearer(admin.token));
    expect(byAgent.body.data).toHaveLength(2);

    const high = await request(harness.app)
      .get('/api/v1/admin/leads?priority=HIGH')
      .set(bearer(admin.token));
    expect(high.body.data.map((lead: { enquiryId: string }) => lead.enquiryId)).toEqual([
      first.id,
    ]);

    const search = await request(harness.app)
      .get('/api/v1/admin/leads?q=kadthal vikram')
      .set(bearer(admin.token));
    expect(search.body.data.map((lead: { enquiryId: string }) => lead.enquiryId)).toEqual([
      second.id,
    ]);

    const paged = await request(harness.app)
      .get('/api/v1/admin/leads?page=2&limit=2')
      .set(bearer(admin.token));
    expect(paged.body.data).toHaveLength(1);
    expect(paged.body.meta.pagination).toMatchObject({
      page: 2,
      total: 3,
      totalPages: 2,
      hasNextPage: false,
      hasPreviousPage: true,
    });

    const conflict = await request(harness.app)
      .get(`/api/v1/admin/leads?assignedAgentId=${agent.id}&unassigned=true`)
      .set(bearer(admin.token));
    expect(conflict.status).toBe(422);

    const agentList = await request(harness.app)
      .get('/api/v1/agent/leads')
      .set(bearer(agent.token));
    expect(agentList.status).toBe(200);
    expect(agentList.body.data).toHaveLength(2);
    expect(
      agentList.body.data.every(
        (lead: { assignedAgent: { id: string } }) => lead.assignedAgent.id === agent.id,
      ),
    ).toBe(true);

    const otherAgentList = await request(harness.app)
      .get('/api/v1/agent/leads')
      .set(bearer(otherAgent.token));
    expect(otherAgentList.status).toBe(200);
    expect(otherAgentList.body.data).toEqual([]);

    const agentFiltered = await request(harness.app)
      .get('/api/v1/agent/leads?priority=HIGH')
      .set(bearer(agent.token));
    expect(agentFiltered.body.data.map((lead: { enquiryId: string }) => lead.enquiryId)).toEqual([
      first.id,
    ]);

    const agentDetail = await request(harness.app)
      .get(`/api/v1/agent/leads/${leadForThird.id}`)
      .set(bearer(agent.token));
    expect(agentDetail.status).toBe(404);

    const ownLead = adminAll.body.data.find(
      (lead: { enquiryId: string }) => lead.enquiryId === first.id,
    );
    const agentOwnDetail = await request(harness.app)
      .get(`/api/v1/agent/leads/${ownLead.id}`)
      .set(bearer(agent.token));
    expect(agentOwnDetail.status).toBe(200);
    expect(agentOwnDetail.body.data).toMatchObject({
      id: ownLead.id,
      enquiry: { id: first.id, name: 'Asha Buyer' },
    });

    const adminDetail = await request(harness.app)
      .get(`/api/v1/admin/leads/${ownLead.id}`)
      .set(bearer(admin.token));
    expect(adminDetail.status).toBe(200);

    const userAdminList = await request(harness.app)
      .get('/api/v1/admin/leads')
      .set(bearer(user.token));
    expect(userAdminList.status).toBe(403);

    const userAgentList = await request(harness.app)
      .get('/api/v1/agent/leads')
      .set(bearer(user.token));
    expect(userAgentList.status).toBe(403);

    const anonymous = await request(harness.app).get('/api/v1/agent/leads');
    expect(anonymous.status).toBe(401);
  });

  it('tracks lead status transitions, syncs the enquiry status and records history', async () => {
    const enquiry = await submitEnquiry(firstPropertyId);
    const lead = harness.leads.leads.find((item) => item.enquiryId === enquiry.id)!;

    const userAttempt = await request(harness.app)
      .patch(`/api/v1/admin/leads/${lead.id}/status`)
      .set(bearer(user.token))
      .send({ status: 'CONTACTED' });
    expect(userAttempt.status).toBe(403);

    const agentAttempt = await request(harness.app)
      .patch(`/api/v1/admin/leads/${lead.id}/status`)
      .set(bearer(agent.token))
      .send({ status: 'CONTACTED' });
    expect(agentAttempt.status).toBe(403);

    advance(harness, 1000);
    const contacted = await request(harness.app)
      .patch(`/api/v1/admin/leads/${lead.id}/status`)
      .set(bearer(admin.token))
      .send({ status: 'CONTACTED', note: 'Called the customer.' });
    expect(contacted.status).toBe(200);
    expect(contacted.body.data).toMatchObject({
      status: 'CONTACTED',
      convertedAt: null,
      closedAt: null,
      enquiry: { status: 'CONTACTED' },
    });
    expect(contacted.body.data.activities[0]).toMatchObject({
      type: 'STATUS_CHANGE',
      note: 'Called the customer.',
      actor: { id: admin.id },
    });
    expect(harness.leads.enquiries[0]?.status).toBe('CONTACTED');

    const sameStatus = await request(harness.app)
      .patch(`/api/v1/admin/leads/${lead.id}/status`)
      .set(bearer(admin.token))
      .send({ status: 'CONTACTED' });
    expect(sameStatus.status).toBe(409);
    expect(sameStatus.body.error.code).toBe('INVALID_STATUS_TRANSITION');

    advance(harness, 1000);
    const interested = await request(harness.app)
      .patch(`/api/v1/admin/leads/${lead.id}/status`)
      .set(bearer(admin.token))
      .send({ status: 'INTERESTED' });
    expect(interested.status).toBe(200);
    expect(interested.body.data.activities[0].note).toBe(
      'Status changed from CONTACTED to INTERESTED',
    );

    advance(harness, 1000);
    const converted = await request(harness.app)
      .patch(`/api/v1/admin/leads/${lead.id}/status`)
      .set(bearer(admin.token))
      .send({ status: 'CONVERTED' });
    expect(converted.status).toBe(200);
    expect(converted.body.data.convertedAt).toBe(harness.clock.now.toISOString());
    expect(converted.body.data.closedAt).toBeNull();

    advance(harness, 1000);
    const closed = await request(harness.app)
      .patch(`/api/v1/admin/leads/${lead.id}/status`)
      .set(bearer(admin.token))
      .send({ status: 'CLOSED' });
    expect(closed.status).toBe(200);
    expect(closed.body.data.closedAt).toBe(harness.clock.now.toISOString());
    expect(closed.body.data.convertedAt).toBe(converted.body.data.convertedAt);

    const reopenInvalid = await request(harness.app)
      .patch(`/api/v1/admin/leads/${lead.id}/status`)
      .set(bearer(admin.token))
      .send({ status: 'NEW' });
    expect(reopenInvalid.status).toBe(409);

    advance(harness, 1000);
    const reopened = await request(harness.app)
      .patch(`/api/v1/admin/leads/${lead.id}/status`)
      .set(bearer(admin.token))
      .send({ status: 'FOLLOW_UP' });
    expect(reopened.status).toBe(200);
    expect(reopened.body.data).toMatchObject({
      status: 'FOLLOW_UP',
      closedAt: null,
      convertedAt: converted.body.data.convertedAt,
      enquiry: { status: 'FOLLOW_UP' },
    });

    const fresh = await submitEnquiry(secondPropertyId, otherUser.token, {
      email: 'vikram@example.com',
      phone: '9123456789',
      name: 'Vikram Buyer',
    });
    const freshLead = harness.leads.leads.find((item) => item.enquiryId === fresh.id)!;
    const skip = await request(harness.app)
      .patch(`/api/v1/admin/leads/${freshLead.id}/status`)
      .set(bearer(admin.token))
      .send({ status: 'CONVERTED' });
    expect(skip.status).toBe(409);
    expect(skip.body.error.code).toBe('INVALID_STATUS_TRANSITION');

    const unknown = await request(harness.app)
      .patch(`/api/v1/admin/leads/${UNKNOWN_ID}/status`)
      .set(bearer(admin.token))
      .send({ status: 'CONTACTED' });
    expect(unknown.status).toBe(404);
    expect(unknown.body.error.code).toBe('LEAD_NOT_FOUND');

    expect(
      harness.leads.auditLogs.filter((log) => log.action === 'lead.status_changed'),
    ).toHaveLength(5);
  });

  it('lets assigned agents and admins add follow-up activities with validation', async () => {
    const enquiry = await submitEnquiry(firstPropertyId);
    const lead = harness.leads.leads.find((item) => item.enquiryId === enquiry.id)!;

    // Before assignment the agent cannot see or touch the lead.
    const beforeAssign = await request(harness.app)
      .post(`/api/v1/agent/leads/${lead.id}/activities`)
      .set(bearer(agent.token))
      .send({ type: 'NOTE', note: 'Trying to reach the customer.' });
    expect(beforeAssign.status).toBe(404);
    expect(beforeAssign.body.error.code).toBe('LEAD_NOT_FOUND');

    advance(harness, 1000);
    const assigned = await request(harness.app)
      .post(`/api/v1/admin/enquiries/${enquiry.id}/assign`)
      .set(bearer(admin.token))
      .send({ agentId: agent.id });
    expect(assigned.status).toBe(200);

    advance(harness, 1000);
    const call = await request(harness.app)
      .post(`/api/v1/agent/leads/${lead.id}/activities`)
      .set(bearer(agent.token))
      .send({
        type: 'CALL',
        note: 'Customer asked for the layout plan.',
        completedAt: harness.clock.now.toISOString(),
      });
    expect(call.status).toBe(201);
    expect(call.body.data).toMatchObject({
      leadId: lead.id,
      type: 'CALL',
      note: 'Customer asked for the layout plan.',
      completedAt: harness.clock.now.toISOString(),
      dueAt: null,
      actor: { id: agent.id, name: 'Ravi Agent' },
    });

    const otherAgentAttempt = await request(harness.app)
      .post(`/api/v1/agent/leads/${lead.id}/activities`)
      .set(bearer(otherAgent.token))
      .send({ type: 'NOTE', note: 'Not my lead.' });
    expect(otherAgentAttempt.status).toBe(404);

    const userAttempt = await request(harness.app)
      .post(`/api/v1/agent/leads/${lead.id}/activities`)
      .set(bearer(user.token))
      .send({ type: 'NOTE', note: 'Not allowed.' });
    expect(userAttempt.status).toBe(403);

    advance(harness, 1000);
    const dueAt = new Date(harness.clock.now.getTime() + 24 * 60 * 60 * 1000).toISOString();
    const followUp = await request(harness.app)
      .post(`/api/v1/admin/leads/${lead.id}/activities`)
      .set(bearer(admin.token))
      .send({ type: 'FOLLOW_UP', dueAt });
    expect(followUp.status).toBe(201);
    expect(followUp.body.data).toMatchObject({
      type: 'FOLLOW_UP',
      dueAt,
      note: null,
      actor: { id: admin.id },
    });

    const adminNote = await request(harness.app)
      .post(`/api/v1/admin/leads/${lead.id}/activities`)
      .set(bearer(admin.token))
      .send({ type: 'NOTE', note: 'Shared the DTCP certificate with the customer.' });
    expect(adminNote.status).toBe(201);

    const detail = await request(harness.app)
      .get(`/api/v1/agent/leads/${lead.id}`)
      .set(bearer(agent.token));
    expect(detail.status).toBe(200);
    expect(detail.body.data.activities.map((activity: { type: string }) => activity.type)).toEqual([
      'NOTE',
      'FOLLOW_UP',
      'CALL',
      'ASSIGNMENT',
    ]);

    const missingNote = await request(harness.app)
      .post(`/api/v1/admin/leads/${lead.id}/activities`)
      .set(bearer(admin.token))
      .send({ type: 'NOTE' });
    expect(missingNote.status).toBe(422);

    const missingDue = await request(harness.app)
      .post(`/api/v1/admin/leads/${lead.id}/activities`)
      .set(bearer(admin.token))
      .send({ type: 'FOLLOW_UP', note: 'Call back later.' });
    expect(missingDue.status).toBe(422);

    const systemType = await request(harness.app)
      .post(`/api/v1/admin/leads/${lead.id}/activities`)
      .set(bearer(admin.token))
      .send({ type: 'STATUS_CHANGE', note: 'Manual status change.' });
    expect(systemType.status).toBe(422);

    const emptyActivity = await request(harness.app)
      .post(`/api/v1/admin/leads/${lead.id}/activities`)
      .set(bearer(admin.token))
      .send({ type: 'CALL' });
    expect(emptyActivity.status).toBe(422);

    const unknownLead = await request(harness.app)
      .post(`/api/v1/admin/leads/${UNKNOWN_ID}/activities`)
      .set(bearer(admin.token))
      .send({ type: 'NOTE', note: 'No such lead.' });
    expect(unknownLead.status).toBe(404);
    expect(unknownLead.body.error.code).toBe('LEAD_NOT_FOUND');

    expect(
      harness.leads.auditLogs.filter((log) => log.action === 'lead.activity_added'),
    ).toHaveLength(3);
  });
});

describe('property views, recently viewed and notifications', () => {
  let harness: Harness;
  let admin: Actor;
  let user: Actor;
  let otherUser: Actor;
  let agent: Actor;
  let firstPropertyId: string;
  let secondPropertyId: string;

  beforeEach(async () => {
    harness = buildHarness();
    admin = await createActor(harness, 'Platform Admin', 'admin@example.com', ['admin']);
    user = await createActor(harness, 'Asha User', 'asha@example.com', ['user']);
    otherUser = await createActor(harness, 'Vikram User', 'vikram@example.com', ['user']);
    agent = await createActor(harness, 'Ravi Agent', 'ravi.agent@example.com', ['agent']);
    firstPropertyId = await createPublishedProperty(
      harness,
      admin.token,
      'Gated Villa Plot in Shadnagar',
    );
    secondPropertyId = await createPublishedProperty(
      harness,
      admin.token,
      'Premium Open Plot in Kadthal',
    );
  });

  it('tracks anonymous and signed-in property views and rejects unpublished properties', async () => {
    const draft = await request(harness.app)
      .post('/api/v1/properties')
      .set(bearer(admin.token))
      .send({
        title: 'Draft Plot in Shadnagar',
        description:
          'A 300 square yard DTCP approved villa plot in a gated layout with clear title.',
        propertyTypeId: PROPERTY_FIXTURES.propertyTypes.openPlots,
        listingType: 'SALE',
        price: 3500000,
        area: 300,
        areaUnit: 'SQ_YARD',
        locationId: PROPERTY_FIXTURES.locations.shadnagar,
        address: 'Survey 12, Shadnagar, Telangana',
      });
    expect(draft.status).toBe(201);

    const anonymous = await request(harness.app)
      .post(`/api/v1/properties/${firstPropertyId}/views`)
      .send({ visitorId: 'visitor-12345', referrer: 'https://example.com/search' });
    expect(anonymous.status).toBe(201);
    expect(anonymous.body.data).toEqual({
      recorded: true,
      viewedAt: '2026-06-01T10:00:00.000Z',
    });
    expect(harness.viewRepository.views[0]).toMatchObject({
      propertyId: firstPropertyId,
      userId: null,
      visitorId: 'visitor-12345',
      referrer: 'https://example.com/search',
      ipHash: expect.stringMatching(/^[a-f0-9]{64}$/),
    });

    const onDraft = await request(harness.app)
      .post(`/api/v1/properties/${draft.body.data.id}/views`)
      .send({});
    expect(onDraft.status).toBe(404);
    expect(onDraft.body.error.code).toBe('PROPERTY_NOT_FOUND');

    const unknown = await request(harness.app)
      .post(`/api/v1/properties/${UNKNOWN_ID}/views`)
      .send({});
    expect(unknown.status).toBe(404);

    const badVisitor = await request(harness.app)
      .post(`/api/v1/properties/${firstPropertyId}/views`)
      .send({ visitorId: 'bad id!' });
    expect(badVisitor.status).toBe(422);

    const badBody = await request(harness.app)
      .post(`/api/v1/properties/${firstPropertyId}/views`)
      .send({ referrer: 'not-a-url' });
    expect(badBody.status).toBe(422);

    advance(harness, 1000);
    const signedIn = await request(harness.app)
      .post(`/api/v1/properties/${firstPropertyId}/views`)
      .set(bearer(user.token))
      .send({});
    expect(signedIn.status).toBe(201);
    expect(harness.viewRepository.views[1]).toMatchObject({
      propertyId: firstPropertyId,
      userId: user.id,
      visitorId: null,
    });
  });

  it('lists recently viewed published properties without duplicates for the signed-in user', async () => {
    advance(harness, 1000);
    await request(harness.app)
      .post(`/api/v1/properties/${firstPropertyId}/views`)
      .set(bearer(user.token))
      .send({});
    advance(harness, 1000);
    await request(harness.app)
      .post(`/api/v1/properties/${secondPropertyId}/views`)
      .set(bearer(user.token))
      .send({});
    advance(harness, 1000);
    await request(harness.app)
      .post(`/api/v1/properties/${firstPropertyId}/views`)
      .set(bearer(user.token))
      .send({});

    // Another visitor's views must not leak into this list.
    await request(harness.app)
      .post(`/api/v1/properties/${secondPropertyId}/views`)
      .set(bearer(otherUser.token))
      .send({});

    const recent = await request(harness.app)
      .get('/api/v1/users/me/recently-viewed')
      .set(bearer(user.token));
    expect(recent.status).toBe(200);
    expect(recent.body.data).toHaveLength(2);
    expect(recent.body.data[0]).toMatchObject({
      viewedAt: harness.clock.now.toISOString(),
      property: { id: firstPropertyId, title: 'Gated Villa Plot in Shadnagar' },
    });
    expect(recent.body.data[1].property.id).toBe(secondPropertyId);
    expect(recent.body.data[1].viewedAt).toBe('2026-06-01T10:00:02.000Z');

    const limited = await request(harness.app)
      .get('/api/v1/users/me/recently-viewed?limit=1')
      .set(bearer(user.token));
    expect(limited.body.data).toHaveLength(1);
    expect(limited.body.data[0].property.id).toBe(firstPropertyId);

    const otherRecent = await request(harness.app)
      .get('/api/v1/users/me/recently-viewed')
      .set(bearer(otherUser.token));
    expect(otherRecent.body.data).toHaveLength(1);
    expect(otherRecent.body.data[0].property.id).toBe(secondPropertyId);

    // Archiving a property hides it from recently viewed.
    const archived = await request(harness.app)
      .post(`/api/v1/properties/${secondPropertyId}/status`)
      .set(bearer(admin.token))
      .send({ status: 'ARCHIVED' });
    expect(archived.status).toBe(200);

    const afterArchive = await request(harness.app)
      .get('/api/v1/users/me/recently-viewed')
      .set(bearer(user.token));
    expect(afterArchive.body.data).toHaveLength(1);
    expect(afterArchive.body.data[0].property.id).toBe(firstPropertyId);

    const invalidLimit = await request(harness.app)
      .get('/api/v1/users/me/recently-viewed?limit=50')
      .set(bearer(user.token));
    expect(invalidLimit.status).toBe(422);

    const anonymous = await request(harness.app).get('/api/v1/users/me/recently-viewed');
    expect(anonymous.status).toBe(401);
  });

  it('lists notifications and supports mark-read and read-all for the owner only', async () => {
    advance(harness, 1000);
    const created = await request(harness.app)
      .post('/api/v1/enquiries')
      .send(enquiryPayload(firstPropertyId));
    expect(created.status).toBe(201);

    advance(harness, 1000);
    const assigned = await request(harness.app)
      .post(`/api/v1/admin/enquiries/${created.body.data.id}/assign`)
      .set(bearer(admin.token))
      .send({ agentId: agent.id });
    expect(assigned.status).toBe(200);

    const adminInbox = await request(harness.app)
      .get('/api/v1/users/me/notifications')
      .set(bearer(admin.token));
    expect(adminInbox.status).toBe(200);
    expect(adminInbox.body.data).toHaveLength(1);
    const adminNotification = adminInbox.body.data[0];
    expect(adminNotification).toMatchObject({
      type: 'ENQUIRY_RECEIVED',
      title: 'New enquiry received',
      readAt: null,
    });

    // An unread-only filter still returns unread rows; unreadCount stays accurate.
    const unreadOnly = await request(harness.app)
      .get('/api/v1/users/me/notifications?unreadOnly=true')
      .set(bearer(admin.token));
    expect(unreadOnly.body.data).toHaveLength(1);

    const agentInbox = await request(harness.app)
      .get('/api/v1/users/me/notifications')
      .set(bearer(agent.token));
    expect(agentInbox.status).toBe(200);
    expect(agentInbox.body.data).toHaveLength(1);
    expect(agentInbox.body.data[0]).toMatchObject({
      type: 'ENQUIRY_ASSIGNED',
      readAt: null,
    });

    const userInbox = await request(harness.app)
      .get('/api/v1/users/me/notifications')
      .set(bearer(user.token));
    expect(userInbox.status).toBe(200);
    expect(userInbox.body.data).toEqual([]);
    expect(userInbox.body.meta.pagination.total).toBe(0);

    // Another user cannot read or mark someone else's notification.
    const crossRead = await request(harness.app)
      .patch(`/api/v1/users/me/notifications/${adminNotification.id}/read`)
      .set(bearer(agent.token));
    expect(crossRead.status).toBe(404);
    expect(crossRead.body.error.code).toBe('NOTIFICATION_NOT_FOUND');

    advance(harness, 1000);
    const read = await request(harness.app)
      .patch(`/api/v1/users/me/notifications/${adminNotification.id}/read`)
      .set(bearer(admin.token));
    expect(read.status).toBe(200);
    expect(read.body.data.readAt).toBe(harness.clock.now.toISOString());

    const repeated = await request(harness.app)
      .patch(`/api/v1/users/me/notifications/${adminNotification.id}/read`)
      .set(bearer(admin.token));
    expect(repeated.status).toBe(200);
    expect(repeated.body.data.readAt).toBe(read.body.data.readAt);

    const afterReadUnreadOnly = await request(harness.app)
      .get('/api/v1/users/me/notifications?unreadOnly=true')
      .set(bearer(admin.token));
    expect(afterReadUnreadOnly.body.data).toEqual([]);

    // A second enquiry gives admin another unread notification; read-all clears both.
    advance(harness, 1000);
    const second = await request(harness.app)
      .post('/api/v1/enquiries')
      .send(
        enquiryPayload(secondPropertyId, {
          email: 'vikram@example.com',
          phone: '9123456789',
          name: 'Vikram Buyer',
        }),
      );
    expect(second.status).toBe(201);

    const readAll = await request(harness.app)
      .post('/api/v1/users/me/notifications/read-all')
      .set(bearer(admin.token));
    expect(readAll.status).toBe(200);
    expect(readAll.body.data).toEqual({ updated: 1 });

    const afterReadAll = await request(harness.app)
      .get('/api/v1/users/me/notifications')
      .set(bearer(admin.token));
    expect(afterReadAll.body.data).toHaveLength(2);
    expect(
      afterReadAll.body.data.every((item: { readAt: string | null }) => item.readAt !== null),
    ).toBe(true);
    expect(afterReadAll.body.meta.pagination).toMatchObject({ page: 1, limit: 20, total: 2 });

    const badQuery = await request(harness.app)
      .get('/api/v1/users/me/notifications?limit=100')
      .set(bearer(admin.token));
    expect(badQuery.status).toBe(422);

    const anonymous = await request(harness.app).get('/api/v1/users/me/notifications');
    expect(anonymous.status).toBe(401);
  });
});
