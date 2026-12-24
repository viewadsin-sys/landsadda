import { Prisma, type PrismaClient } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createPrismaEnquiryRepository } from '../src/modules/leads/enquiries.repository';
import { createPrismaLeadRepository } from '../src/modules/leads/leads.repository';
import { createPrismaNotificationRepository } from '../src/modules/notifications/notifications.repository';
import { createPrismaViewRepository } from '../src/modules/views/views.repository';

const USER_ID = '11111111-1111-4111-8111-111111111111';
const OTHER_USER_ID = '11111111-1111-4111-8111-111111111112';
const AGENT_ID = '11111111-1111-4111-8111-111111111113';
const PROPERTY_ID = '22222222-2222-4222-8222-222222222222';
const ENQUIRY_ID = '55555555-5555-4555-8555-555555555551';
const LEAD_ID = '66666666-6666-4666-8666-666666666661';
const ACTIVITY_ID = '77777777-7777-4777-8777-777777777771';
const NOTIFICATION_ID = '88888888-8888-4888-8888-888888888881';
const NOW = new Date('2026-06-01T10:00:00.000Z');

function propertyRow(overrides: Record<string, unknown> = {}) {
  return {
    id: PROPERTY_ID,
    title: 'Gated Villa Plot in Shadnagar',
    slug: 'gated-villa-plot-in-shadnagar',
    description:
      'A 300 square yard DTCP approved villa plot in a gated layout with blacktop roads and clear title.',
    propertyTypeId: '99999999-9999-4999-8999-999999999991',
    category: 'OPEN_PLOTS',
    listingType: 'SALE',
    price: new Prisma.Decimal('4500000.00'),
    pricePerSqYard: null,
    area: new Prisma.Decimal('300.00'),
    areaUnit: 'SQ_YARD',
    locationId: '99999999-9999-4999-8999-999999999992',
    address: 'Survey 45, Kadthal Road, Shadnagar, Telangana',
    latitude: null,
    longitude: null,
    facing: null,
    approvalType: 'DTCP',
    reraNumber: null,
    developerId: null,
    videoUrl: null,
    isFeatured: false,
    seoTitle: null,
    seoDescription: null,
    status: 'PUBLISHED',
    rejectionReason: null,
    submittedAt: NOW,
    approvedAt: NOW,
    rejectedAt: null,
    publishedAt: NOW,
    soldOrRentedAt: null,
    createdById: USER_ID,
    assignedAgentId: null,
    deletedAt: null,
    createdAt: NOW,
    updatedAt: NOW,
    propertyType: { id: '99999999-9999-4999-8999-999999999991', name: 'Open Plots', slug: 'open-plots' },
    location: { id: '99999999-9999-4999-8999-999999999992', name: 'Shadnagar', slug: 'shadnagar' },
    developer: null,
    createdBy: { id: USER_ID, name: 'Platform Admin' },
    assignedAgent: null,
    images: [],
    specifications: [],
    amenities: [],
    ...overrides,
  };
}

function userRow(id = USER_ID, name = 'Asha Buyer', email = 'asha@example.com') {
  return { id, name, email };
}

function activityRow(overrides: Record<string, unknown> = {}) {
  return {
    id: ACTIVITY_ID,
    leadId: LEAD_ID,
    actorId: USER_ID,
    type: 'CALL',
    note: 'Customer asked for the layout plan.',
    dueAt: null,
    completedAt: null,
    createdAt: NOW,
    actor: userRow(USER_ID, 'Platform Admin', 'admin@example.com'),
    ...overrides,
  };
}

function enquiryRow(overrides: Record<string, unknown> = {}) {
  return {
    id: ENQUIRY_ID,
    propertyId: PROPERTY_ID,
    userId: USER_ID,
    name: 'Asha Buyer',
    phone: '9876543210',
    email: 'asha@example.com',
    message: 'Please share the price and approval details.',
    propertyReference: 'LS-1042',
    source: 'PROPERTY_PAGE',
    status: 'NEW',
    ipHash: 'a'.repeat(64),
    userAgent: 'vitest',
    createdAt: NOW,
    updatedAt: NOW,
    property: propertyRow(),
    user: userRow(),
    lead: {
      id: LEAD_ID,
      enquiryId: ENQUIRY_ID,
      propertyId: PROPERTY_ID,
      assignedAgentId: null,
      assignedById: null,
      status: 'NEW',
      priority: 'MEDIUM',
      assignedAt: null,
      convertedAt: null,
      closedAt: null,
      createdAt: NOW,
      updatedAt: NOW,
      assignedAgent: null,
      assignedBy: null,
      activities: [],
    },
    ...overrides,
  };
}

function leadRow(overrides: Record<string, unknown> = {}) {
  return {
    id: LEAD_ID,
    enquiryId: ENQUIRY_ID,
    propertyId: PROPERTY_ID,
    assignedAgentId: AGENT_ID,
    assignedById: USER_ID,
    status: 'CONTACTED',
    priority: 'HIGH',
    assignedAt: NOW,
    convertedAt: null,
    closedAt: null,
    createdAt: NOW,
    updatedAt: NOW,
    enquiry: enquiryRow(),
    property: propertyRow(),
    assignedAgent: userRow(AGENT_ID, 'Ravi Agent', 'ravi.agent@example.com'),
    assignedBy: userRow(USER_ID, 'Platform Admin', 'admin@example.com'),
    activities: [activityRow()],
    ...overrides,
  };
}

function transactionMock(client: Record<string, unknown>) {
  return vi.fn(async (arg: unknown) => {
    if (typeof arg === 'function') {
      return (arg as (tx: unknown) => Promise<unknown>)(client);
    }
    return Promise.all(arg as Promise<unknown>[]);
  });
}

function createFakePrisma() {
  const enquiry = {
    count: vi.fn(),
    findMany: vi.fn(),
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  };
  const lead = {
    count: vi.fn(),
    findMany: vi.fn(),
    findUnique: vi.fn(),
    findUniqueOrThrow: vi.fn(),
    update: vi.fn(),
  };
  const enquiryActivity = {
    create: vi.fn().mockResolvedValue(activityRow()),
  };
  const notification = {
    count: vi.fn(),
    findMany: vi.fn(),
    findFirst: vi.fn(),
    create: vi.fn(),
    createMany: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
  };
  const propertyView = {
    create: vi.fn().mockResolvedValue({}),
    findMany: vi.fn(),
  };
  const user = {
    findMany: vi.fn(),
    findUnique: vi.fn(),
  };
  const auditLog = { create: vi.fn().mockResolvedValue({}) };
  const client = {
    enquiry,
    lead,
    enquiryActivity,
    notification,
    propertyView,
    user,
    auditLog,
  } as Record<string, unknown>;
  client.$transaction = transactionMock(client);

  return {
    prisma: client as unknown as PrismaClient,
    enquiry,
    lead,
    enquiryActivity,
    notification,
    propertyView,
    user,
    auditLog,
  };
}

describe('Prisma enquiry repository', () => {
  let fake: ReturnType<typeof createFakePrisma>;

  beforeEach(() => {
    fake = createFakePrisma();
  });

  it('finds recent duplicates and creates the enquiry with a nested lead', async () => {
    const repository = createPrismaEnquiryRepository(fake.prisma);
    const since = new Date('2026-06-01T09:50:00.000Z');

    fake.enquiry.findFirst.mockResolvedValueOnce({ id: ENQUIRY_ID });
    expect(
      await repository.findRecentEnquiry({
        email: 'asha@example.com',
        phone: '9876543210',
        propertyId: PROPERTY_ID,
        since,
      }),
    ).toBe(ENQUIRY_ID);
    expect(fake.enquiry.findFirst).toHaveBeenCalledWith({
      where: {
        propertyId: PROPERTY_ID,
        createdAt: { gte: since },
        OR: [{ email: 'asha@example.com' }, { phone: '9876543210' }],
      },
      orderBy: { createdAt: 'desc' },
      select: { id: true },
    });

    fake.enquiry.findFirst.mockResolvedValueOnce(null);
    expect(
      await repository.findRecentEnquiry({
        email: 'asha@example.com',
        phone: '9876543210',
        propertyId: null,
        since,
      }),
    ).toBeNull();

    fake.enquiry.create.mockResolvedValueOnce(enquiryRow());
    const created = await repository.createEnquiry({
      name: 'Asha Buyer',
      phone: '9876543210',
      email: 'asha@example.com',
      message: 'Please share the price and approval details.',
      propertyId: PROPERTY_ID,
      propertyReference: 'LS-1042',
      source: 'PROPERTY_PAGE',
      userId: USER_ID,
      ipHash: 'a'.repeat(64),
      userAgent: 'vitest',
      createdAt: NOW,
    });

    expect(fake.enquiry.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        name: 'Asha Buyer',
        email: 'asha@example.com',
        phone: '9876543210',
        status: 'NEW',
        userId: USER_ID,
        lead: { create: { propertyId: PROPERTY_ID, status: 'NEW', priority: 'MEDIUM' } },
      }),
      include: expect.any(Object),
    });
    expect(created).toMatchObject({
      id: ENQUIRY_ID,
      propertyId: PROPERTY_ID,
      source: 'PROPERTY_PAGE',
      user: { id: USER_ID, name: 'Asha Buyer' },
      property: { id: PROPERTY_ID, price: 4500000 },
      lead: { id: LEAD_ID, status: 'NEW', priority: 'MEDIUM', activities: [] },
    });
  });

  it('filters admin lists by date, status and multi-word search with pagination', async () => {
    const repository = createPrismaEnquiryRepository(fake.prisma);
    fake.enquiry.count.mockResolvedValueOnce(1);
    fake.enquiry.findMany.mockResolvedValueOnce([enquiryRow()]);

    const result = await repository.listEnquiries(
      {
        q: 'asha shadnagar',
        status: 'NEW',
        source: 'PROPERTY_PAGE',
        propertyId: PROPERTY_ID,
        from: new Date('2026-06-01T00:00:00.000Z'),
        to: new Date('2026-06-30T23:59:59.000Z'),
      },
      2,
      10,
    );

    const expectedWhere = {
      status: 'NEW',
      source: 'PROPERTY_PAGE',
      propertyId: PROPERTY_ID,
      createdAt: {
        gte: new Date('2026-06-01T00:00:00.000Z'),
        lte: new Date('2026-06-30T23:59:59.000Z'),
      },
      AND: [
        {
          OR: [
            { name: { contains: 'asha' } },
            { email: { contains: 'asha' } },
            { phone: { contains: 'asha' } },
            { message: { contains: 'asha' } },
            { propertyReference: { contains: 'asha' } },
            { property: { title: { contains: 'asha' } } },
          ],
        },
        {
          OR: [
            { name: { contains: 'shadnagar' } },
            { email: { contains: 'shadnagar' } },
            { phone: { contains: 'shadnagar' } },
            { message: { contains: 'shadnagar' } },
            { propertyReference: { contains: 'shadnagar' } },
            { property: { title: { contains: 'shadnagar' } } },
          ],
        },
      ],
    };

    expect(fake.enquiry.count).toHaveBeenCalledWith({ where: expectedWhere });
    expect(fake.enquiry.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expectedWhere,
        orderBy: { createdAt: 'desc' },
        skip: 10,
        take: 10,
      }),
    );
    expect(result.total).toBe(1);
    expect(result.items[0]?.id).toBe(ENQUIRY_ID);
  });

  it('scopes own enquiries to the user and sends notifications only to lead readers', async () => {
    const repository = createPrismaEnquiryRepository(fake.prisma);
    fake.enquiry.count.mockResolvedValueOnce(2);
    fake.enquiry.findMany.mockResolvedValueOnce([enquiryRow()]);

    const list = await repository.listEnquiriesForUser(USER_ID, 1, 12);
    expect(fake.enquiry.count).toHaveBeenCalledWith({ where: { userId: USER_ID } });
    expect(fake.enquiry.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: USER_ID }, skip: 0, take: 12 }),
    );
    expect(list.total).toBe(2);
    expect(list.items[0]?.lead?.id).toBe(LEAD_ID);

    fake.user.findMany.mockResolvedValueOnce([
      {
        id: USER_ID,
        roles: [{ role: { permissions: ['*'] } }],
      },
      {
        id: OTHER_USER_ID,
        roles: [{ role: { permissions: ['leads.read', 'profile.read'] } }],
      },
      {
        id: AGENT_ID,
        roles: [{ role: { permissions: ['leads.read.assigned'] } }],
      },
    ]);
    expect(await repository.findLeadRecipientIds()).toEqual([USER_ID, OTHER_USER_ID]);

    await repository.createNotifications([
      { userId: USER_ID, type: 'ENQUIRY_RECEIVED', title: 'New enquiry', message: 'Test' },
      {
        userId: OTHER_USER_ID,
        type: 'ENQUIRY_ASSIGNED',
        title: 'Assigned',
        message: 'Test 2',
        data: { leadId: LEAD_ID },
      },
    ]);
    expect(fake.notification.createMany).toHaveBeenCalledWith({
      data: [
        {
          userId: USER_ID,
          type: 'ENQUIRY_RECEIVED',
          title: 'New enquiry',
          message: 'Test',
          data: undefined,
        },
        {
          userId: OTHER_USER_ID,
          type: 'ENQUIRY_ASSIGNED',
          title: 'Assigned',
          message: 'Test 2',
          data: { leadId: LEAD_ID },
        },
      ],
    });

    await repository.recordAuditLog({
      userId: USER_ID,
      action: 'enquiry.created',
      entityType: 'enquiry',
      entityId: ENQUIRY_ID,
      newValues: { propertyId: PROPERTY_ID },
    });
    expect(fake.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: USER_ID,
        action: 'enquiry.created',
        entityType: 'enquiry',
        entityId: ENQUIRY_ID,
        newValues: { propertyId: PROPERTY_ID },
      }),
    });
  });
});

describe('Prisma lead repository', () => {
  let fake: ReturnType<typeof createFakePrisma>;

  beforeEach(() => {
    fake = createFakePrisma();
  });

  it('lists leads with ownership filters and search', async () => {
    const repository = createPrismaLeadRepository(fake.prisma);
    fake.lead.count.mockResolvedValueOnce(1);
    fake.lead.findMany.mockResolvedValueOnce([leadRow()]);

    const result = await repository.listLeads(
      {
        status: 'CONTACTED',
        priority: 'HIGH',
        propertyId: PROPERTY_ID,
        q: 'asha plot',
        unassigned: true,
        from: new Date('2026-06-01T00:00:00.000Z'),
        to: new Date('2026-06-30T23:59:59.000Z'),
      },
      1,
      20,
    );

    const where = fake.lead.count.mock.calls[0]?.[0]?.where;
    expect(where).toMatchObject({
      status: 'CONTACTED',
      priority: 'HIGH',
      propertyId: PROPERTY_ID,
      assignedAgentId: null,
      createdAt: {
        gte: new Date('2026-06-01T00:00:00.000Z'),
        lte: new Date('2026-06-30T23:59:59.000Z'),
      },
    });
    expect(where.AND).toHaveLength(2);
    expect(fake.lead.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: { createdAt: 'desc' },
        skip: 0,
        take: 20,
      }),
    );
    expect(result.total).toBe(1);
    expect(result.items[0]).toMatchObject({
      id: LEAD_ID,
      enquiryId: ENQUIRY_ID,
      assignedAgent: { id: AGENT_ID, name: 'Ravi Agent' },
      assignedBy: { id: USER_ID },
      property: { id: PROPERTY_ID, price: 4500000 },
      enquiry: { id: ENQUIRY_ID, name: 'Asha Buyer' },
    });

    fake.lead.count.mockClear();
    fake.lead.findMany.mockResolvedValueOnce([]);
    await repository.listLeads({ assignedAgentId: AGENT_ID }, 1, 10);
    expect(fake.lead.count.mock.calls[0]?.[0]?.where).toEqual({ assignedAgentId: AGENT_ID });
  });

  it('loads, assigns and unassigns leads with an activity row', async () => {
    const repository = createPrismaLeadRepository(fake.prisma);

    fake.lead.findUnique.mockResolvedValueOnce(leadRow());
    const found = await repository.findLeadById(LEAD_ID);
    expect(found?.activities[0]).toMatchObject({ id: ACTIVITY_ID, type: 'CALL' });
    expect(found?.property?.id).toBe(PROPERTY_ID);

    fake.lead.findUnique.mockResolvedValueOnce(null);
    expect(await repository.findLeadById('missing')).toBeNull();

    fake.lead.findUnique.mockResolvedValueOnce(leadRow());
    expect((await repository.findLeadByEnquiryId(ENQUIRY_ID))?.id).toBe(LEAD_ID);

    fake.lead.update.mockResolvedValueOnce(leadRow());
    fake.lead.findUniqueOrThrow.mockResolvedValueOnce(leadRow());
    const assigned = await repository.assignLead(LEAD_ID, {
      assignedAgentId: AGENT_ID,
      assignedById: USER_ID,
      priority: 'URGENT',
      at: NOW,
      activityNote: 'Assigned to Ravi Agent',
    });
    expect(fake.lead.update).toHaveBeenCalledWith({
      where: { id: LEAD_ID },
      data: {
        assignedAgentId: AGENT_ID,
        assignedById: USER_ID,
        assignedAt: NOW,
        priority: 'URGENT',
      },
    });
    expect(fake.enquiryActivity.create).toHaveBeenCalledWith({
      data: {
        leadId: LEAD_ID,
        actorId: USER_ID,
        type: 'ASSIGNMENT',
        note: 'Assigned to Ravi Agent',
        createdAt: NOW,
      },
    });
    expect(assigned.id).toBe(LEAD_ID);

    fake.lead.update.mockClear();
    fake.enquiryActivity.create.mockClear();
    fake.lead.findUniqueOrThrow.mockResolvedValueOnce(leadRow({ assignedAgentId: null, assignedAgent: null }));
    await repository.assignLead(LEAD_ID, {
      assignedAgentId: null,
      assignedById: USER_ID,
      at: NOW,
      activityNote: 'Lead unassigned',
    });
    expect(fake.lead.update).toHaveBeenCalledWith({
      where: { id: LEAD_ID },
      data: {
        assignedAgentId: null,
        assignedById: USER_ID,
        assignedAt: null,
      },
    });
  });

  it('updates status on the lead and enquiry, adds activities and writes audits', async () => {
    const repository = createPrismaLeadRepository(fake.prisma);
    fake.lead.findUniqueOrThrow
      .mockResolvedValueOnce({ enquiryId: ENQUIRY_ID })
      .mockResolvedValueOnce(leadRow({ status: 'CONVERTED', convertedAt: NOW, closedAt: NOW }));
    fake.lead.update.mockResolvedValueOnce(leadRow());

    const updated = await repository.updateLeadStatus(LEAD_ID, {
      status: 'CONVERTED',
      actorId: USER_ID,
      note: 'Deal closed.',
      at: NOW,
      convertedAt: NOW,
      closedAt: null,
    });

    expect(fake.lead.update).toHaveBeenCalledWith({
      where: { id: LEAD_ID },
      data: { status: 'CONVERTED', convertedAt: NOW, closedAt: null },
    });
    expect(fake.enquiry.update).toHaveBeenCalledWith({
      where: { id: ENQUIRY_ID },
      data: { status: 'CONVERTED' },
    });
    expect(fake.enquiryActivity.create).toHaveBeenCalledWith({
      data: {
        leadId: LEAD_ID,
        actorId: USER_ID,
        type: 'STATUS_CHANGE',
        note: 'Deal closed.',
        createdAt: NOW,
      },
    });
    expect(updated.status).toBe('CONVERTED');

    fake.enquiryActivity.create.mockClear();
    const activity = await repository.addActivity({
      leadId: LEAD_ID,
      actorId: AGENT_ID,
      type: 'CALL',
      note: 'Called customer.',
      dueAt: null,
      completedAt: NOW,
      createdAt: NOW,
    });
    expect(fake.enquiryActivity.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        leadId: LEAD_ID,
        actorId: AGENT_ID,
        type: 'CALL',
        note: 'Called customer.',
      }),
      include: { actor: { select: { id: true, name: true, email: true } } },
    });
    expect(activity).toMatchObject({ id: ACTIVITY_ID, leadId: LEAD_ID, type: 'CALL' });

    fake.user.findUnique.mockResolvedValueOnce({
      id: AGENT_ID,
      name: 'Ravi Agent',
      email: 'ravi.agent@example.com',
      status: 'ACTIVE',
      deletedAt: null,
      roles: [{ role: { slug: 'agent' } }],
    });
    expect(await repository.findUserById(AGENT_ID)).toMatchObject({ roles: ['agent'] });
    fake.user.findUnique.mockResolvedValueOnce(null);
    expect(await repository.findUserById('missing')).toBeNull();

    await repository.createNotifications([
      {
        userId: AGENT_ID,
        type: 'ENQUIRY_ASSIGNED',
        title: 'New lead assigned to you',
        message: 'Asha Buyer sent an enquiry.',
        data: { leadId: LEAD_ID },
      },
    ]);
    expect(fake.notification.createMany).toHaveBeenCalled();

    await repository.recordAuditLog({
      userId: USER_ID,
      action: 'lead.assigned',
      entityType: 'lead',
      entityId: LEAD_ID,
      newValues: { assignedAgentId: AGENT_ID },
    });
    expect(fake.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ action: 'lead.assigned', entityId: LEAD_ID }),
    });
  });
});

describe('Prisma property views repository', () => {
  it('records views and lists deduplicated published recently viewed properties', async () => {
    const fake = createFakePrisma();
    const repository = createPrismaViewRepository(fake.prisma);

    await repository.recordView({
      propertyId: PROPERTY_ID,
      userId: USER_ID,
      visitorId: null,
      ipHash: 'a'.repeat(64),
      userAgent: 'vitest',
      referrer: null,
      viewedAt: NOW,
    });
    expect(fake.propertyView.create).toHaveBeenCalledWith({
      data: {
        propertyId: PROPERTY_ID,
        userId: USER_ID,
        visitorId: null,
        ipHash: 'a'.repeat(64),
        userAgent: 'vitest',
        referrer: null,
        viewedAt: NOW,
      },
    });

    const later = new Date('2026-06-01T11:00:00.000Z');
    fake.propertyView.findMany.mockResolvedValueOnce([
      { propertyId: PROPERTY_ID, viewedAt: later, property: propertyRow({ id: PROPERTY_ID }) },
      { propertyId: PROPERTY_ID, viewedAt: NOW, property: propertyRow({ id: PROPERTY_ID }) },
    ]);

    const recent = await repository.listRecentlyViewed(USER_ID, 5);
    expect(fake.propertyView.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: USER_ID, property: { status: 'PUBLISHED', deletedAt: null } },
        orderBy: { viewedAt: 'desc' },
        take: 200,
      }),
    );
    expect(recent).toHaveLength(1);
    expect(recent[0]?.viewedAt).toBe(later);
    expect(recent[0]?.property.id).toBe(PROPERTY_ID);
    expect(recent[0]?.property.price).toBe(4500000);
  });
});

describe('Prisma notifications repository', () => {
  function notificationRow(overrides: Record<string, unknown> = {}) {
    return {
      id: NOTIFICATION_ID,
      userId: USER_ID,
      type: 'ENQUIRY_RECEIVED',
      title: 'New enquiry received',
      message: 'Asha Buyer sent an enquiry.',
      data: { enquiryId: ENQUIRY_ID },
      readAt: null,
      createdAt: NOW,
      ...overrides,
    };
  }

  it('lists by user with unread counts, marks one read and marks all read', async () => {
    const fake = createFakePrisma();
    const repository = createPrismaNotificationRepository(fake.prisma);

    fake.notification.count
      .mockResolvedValueOnce(2)
      .mockResolvedValueOnce(1);
    fake.notification.findMany.mockResolvedValueOnce([notificationRow()]);

    const list = await repository.listForUser(USER_ID, {
      unreadOnly: true,
      page: 2,
      limit: 10,
    });
    expect(fake.notification.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: USER_ID, readAt: null },
        orderBy: { createdAt: 'desc' },
        skip: 10,
        take: 10,
      }),
    );
    expect(list).toMatchObject({
      total: 2,
      unreadCount: 1,
      items: [{ id: NOTIFICATION_ID, type: 'ENQUIRY_RECEIVED', readAt: null }],
    });

    fake.notification.findFirst.mockResolvedValueOnce(null);
    expect(await repository.markRead(USER_ID, NOTIFICATION_ID, NOW)).toBeNull();

    const readAt = new Date('2026-06-01T11:00:00.000Z');
    fake.notification.findFirst.mockResolvedValueOnce(notificationRow());
    fake.notification.update.mockResolvedValueOnce(notificationRow({ readAt }));
    const marked = await repository.markRead(USER_ID, NOTIFICATION_ID, readAt);
    expect(fake.notification.update).toHaveBeenCalledWith({
      where: { id: NOTIFICATION_ID },
      data: { readAt },
    });
    expect(marked?.readAt).toBe(readAt);

    fake.notification.findFirst.mockResolvedValueOnce(notificationRow({ readAt }));
    expect((await repository.markRead(USER_ID, NOTIFICATION_ID, NOW))?.readAt).toBe(readAt);
    expect(fake.notification.update).toHaveBeenCalledTimes(1);

    fake.notification.updateMany.mockResolvedValueOnce({ count: 2 });
    expect(await repository.markAllRead(USER_ID, readAt)).toBe(2);
    expect(fake.notification.updateMany).toHaveBeenCalledWith({
      where: { userId: USER_ID, readAt: null },
      data: { readAt },
    });
  });
});
