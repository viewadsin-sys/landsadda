import { Prisma, type PrismaClient } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createPrismaDeveloperRepository } from '../src/modules/developers/developers.repository';
import { createPrismaLocationRepository } from '../src/modules/locations/locations.repository';

const LOCATION_ID = '22222222-2222-4222-8222-222222222222';
const PARENT_ID = '22222222-2222-4222-8222-222222222221';
const DEVELOPER_ID = '33333333-3333-4333-8333-333333333331';
const NOW = new Date('2026-06-01T10:00:00.000Z');

function locationRow(overrides: Record<string, unknown> = {}) {
  return {
    id: LOCATION_ID,
    parentId: PARENT_ID,
    name: 'Shadnagar',
    slug: 'shadnagar',
    type: 'MANDAL',
    description: 'A fast-growing mandal near Hyderabad.',
    featuredImageUrl: null,
    latitude: new Prisma.Decimal('17.0700000'),
    longitude: new Prisma.Decimal('78.2050000'),
    isFeatured: true,
    isActive: true,
    seoTitle: 'Open Plots in Shadnagar | LANDSADDA',
    seoDescription: 'Compare plots in Shadnagar.',
    deletedAt: null,
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  };
}

function developerRow(overrides: Record<string, unknown> = {}) {
  return {
    id: DEVELOPER_ID,
    name: 'Sunrise Developers',
    slug: 'sunrise-developers',
    description: 'A Hyderabad developer of approved plotted layouts.',
    logoUrl: 'https://cdn.example.com/logo.png',
    coverImageUrl: null,
    websiteUrl: 'https://sunrise.example.com',
    email: 'hello@sunrise.example.com',
    phone: '+919876543210',
    foundedYear: 2005,
    headquarters: 'Hyderabad, Telangana',
    isFeatured: true,
    isActive: true,
    seoTitle: 'Sunrise Developers | LANDSADDA',
    seoDescription: 'Explore Sunrise Developers projects.',
    deletedAt: null,
    createdAt: NOW,
    updatedAt: NOW,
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

function createFakeLocationPrisma() {
  const location = {
    count: vi.fn(),
    findMany: vi.fn(),
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
  };
  const property = { count: vi.fn() };
  const auditLog = { create: vi.fn() };
  const client = { location, property, auditLog } as Record<string, unknown>;
  client.$transaction = transactionMock(client);
  auditLog.create.mockResolvedValue({});

  return { client: client as unknown as PrismaClient, raw: client as typeof client & { $transaction: ReturnType<typeof transactionMock> } };
}

function createFakeDeveloperPrisma() {
  const developer = {
    count: vi.fn(),
    findMany: vi.fn(),
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
  };
  const property = { count: vi.fn() };
  const auditLog = { create: vi.fn() };
  const client = { developer, property, auditLog } as Record<string, unknown>;
  client.$transaction = transactionMock(client);
  auditLog.create.mockResolvedValue({});

  return { client: client as unknown as PrismaClient, raw: client as typeof client & { $transaction: ReturnType<typeof transactionMock> } };
}

describe('Prisma location repository', () => {
  let fake: ReturnType<typeof createFakeLocationPrisma>;

  beforeEach(() => {
    fake = createFakeLocationPrisma();
  });

  it('lists active locations with filters, soft-delete guard, ordering and pagination', async () => {
    const repository = createPrismaLocationRepository(fake.client);
    const raw = fake.raw as unknown as {
      location: {
        count: ReturnType<typeof vi.fn>;
        findMany: ReturnType<typeof vi.fn>;
      };
    };
    raw.location.count.mockResolvedValueOnce(2);
    raw.location.findMany.mockResolvedValueOnce([
      locationRow(),
      locationRow({ id: 'second', name: 'Kadthal', slug: 'kadthal', isFeatured: false }),
    ]);

    const result = await repository.listLocations({
      type: 'MANDAL',
      parentId: PARENT_ID,
      featured: true,
      q: 'shad',
      page: 2,
      limit: 10,
    });

    const countArgs = raw.location.count.mock.calls[0]?.[0] as { where: Record<string, unknown> };
    const findArgs = raw.location.findMany.mock.calls[0]?.[0] as {
      where: Record<string, unknown>;
      orderBy: unknown;
      skip: number;
      take: number;
    };

    expect(countArgs.where).toEqual({
      deletedAt: null,
      isActive: true,
      type: 'MANDAL',
      parentId: PARENT_ID,
      isFeatured: true,
      OR: [{ name: { contains: 'shad' } }, { slug: { contains: 'shad' } }],
    });
    expect(findArgs.orderBy).toEqual({ name: 'asc' });
    expect(findArgs.skip).toBe(10);
    expect(findArgs.take).toBe(10);
    expect(result).toMatchObject({ total: 2, page: 2, limit: 10 });
    expect(result.items[0]).toMatchObject({
      id: LOCATION_ID,
      latitude: 17.07,
      longitude: 78.205,
      parentId: PARENT_ID,
    });
    expect(result.items[1]?.slug).toBe('kadthal');

    raw.location.count.mockResolvedValueOnce(0);
    raw.location.findMany.mockResolvedValueOnce([]);
    await repository.listLocations({ page: 1, limit: 50 });
    expect(raw.location.count.mock.calls[1]?.[0]).toEqual({
      where: { deletedAt: null, isActive: true },
    });
  });

  it('reads locations for management, public slug lookup and slug checks', async () => {
    const repository = createPrismaLocationRepository(fake.client);
    const raw = fake.raw as unknown as {
      location: {
        findMany: ReturnType<typeof vi.fn>;
        findFirst: ReturnType<typeof vi.fn>;
        findUnique: ReturnType<typeof vi.fn>;
      };
    };

    raw.location.findMany.mockResolvedValueOnce([locationRow()]);
    const all = await repository.listAllNonDeleted();
    expect(raw.location.findMany).toHaveBeenCalledWith({
      where: { deletedAt: null },
      orderBy: { name: 'asc' },
    });
    expect(all).toHaveLength(1);

    raw.location.findFirst.mockResolvedValueOnce(locationRow());
    expect((await repository.findLocationById(LOCATION_ID))?.id).toBe(LOCATION_ID);
    expect(raw.location.findFirst).toHaveBeenLastCalledWith({
      where: { id: LOCATION_ID, deletedAt: null },
    });

    raw.location.findFirst.mockResolvedValueOnce(null);
    expect(await repository.findLocationById('missing')).toBeNull();

    raw.location.findFirst.mockResolvedValueOnce(locationRow());
    expect((await repository.findLocationBySlug('shadnagar'))?.slug).toBe('shadnagar');
    expect(raw.location.findFirst).toHaveBeenLastCalledWith({
      where: { slug: 'shadnagar', deletedAt: null, isActive: true },
    });

    raw.location.findUnique.mockResolvedValueOnce({ id: LOCATION_ID });
    expect(await repository.slugExists('shadnagar')).toBe(true);
    raw.location.findUnique.mockResolvedValueOnce(null);
    expect(await repository.slugExists('free-slug')).toBe(false);
  });

  it('creates, updates, soft deletes and counts locations', async () => {
    const repository = createPrismaLocationRepository(fake.client);
    const raw = fake.raw as unknown as {
      location: {
        create: ReturnType<typeof vi.fn>;
        update: ReturnType<typeof vi.fn>;
        updateMany: ReturnType<typeof vi.fn>;
      };
      property: { count: ReturnType<typeof vi.fn> };
    };

    raw.location.create.mockResolvedValueOnce(locationRow());
    const created = await repository.createLocation({
      parentId: PARENT_ID,
      name: 'Shadnagar',
      slug: 'shadnagar',
      type: 'MANDAL',
      description: 'A fast-growing mandal near Hyderabad.',
      featuredImageUrl: null,
      latitude: 17.07,
      longitude: 78.205,
      isFeatured: true,
      isActive: true,
      seoTitle: 'Open Plots in Shadnagar | LANDSADDA',
      seoDescription: 'Compare plots in Shadnagar.',
    });
    expect(raw.location.create).toHaveBeenCalledWith({
      data: {
        parentId: PARENT_ID,
        name: 'Shadnagar',
        slug: 'shadnagar',
        type: 'MANDAL',
        description: 'A fast-growing mandal near Hyderabad.',
        featuredImageUrl: null,
        latitude: 17.07,
        longitude: 78.205,
        isFeatured: true,
        isActive: true,
        seoTitle: 'Open Plots in Shadnagar | LANDSADDA',
        seoDescription: 'Compare plots in Shadnagar.',
      },
    });
    expect(created.id).toBe(LOCATION_ID);

    raw.location.update.mockResolvedValueOnce(
      locationRow({ name: 'New Shadnagar', parentId: null, latitude: null, longitude: null }),
    );
    const updated = await repository.updateLocation(LOCATION_ID, {
      name: 'New Shadnagar',
      parentId: null,
      latitude: null,
      longitude: null,
      isActive: false,
    });
    expect(raw.location.update).toHaveBeenCalledWith({
      where: { id: LOCATION_ID },
      data: {
        name: 'New Shadnagar',
        parentId: null,
        latitude: null,
        longitude: null,
        isActive: false,
      },
    });
    expect(updated.parentId).toBeNull();
    expect(updated.latitude).toBeNull();

    raw.location.updateMany.mockResolvedValueOnce({ count: 1 });
    await repository.softDeleteLocation(LOCATION_ID, NOW);
    expect(raw.location.updateMany).toHaveBeenCalledWith({
      where: { id: LOCATION_ID, deletedAt: null },
      data: { deletedAt: NOW, isActive: false },
    });

    raw.property.count.mockResolvedValueOnce(3);
    expect(await repository.countProperties([LOCATION_ID, PARENT_ID])).toBe(3);
    expect(raw.property.count).toHaveBeenLastCalledWith({
      where: { locationId: { in: [LOCATION_ID, PARENT_ID] }, deletedAt: null },
    });

    raw.property.count.mockResolvedValueOnce(2);
    expect(await repository.countPublishedProperties([LOCATION_ID])).toBe(2);
    expect(raw.property.count).toHaveBeenLastCalledWith({
      where: {
        locationId: { in: [LOCATION_ID] },
        status: 'PUBLISHED',
        deletedAt: null,
      },
    });

    const callsBefore = raw.property.count.mock.calls.length;
    expect(await repository.countProperties([])).toBe(0);
    expect(await repository.countPublishedProperties([])).toBe(0);
    expect(raw.property.count.mock.calls.length).toBe(callsBefore);
  });

  it('writes location audit logs', async () => {
    const repository = createPrismaLocationRepository(fake.client);
    const raw = fake.raw as unknown as { auditLog: { create: ReturnType<typeof vi.fn> } };

    await repository.recordAuditLog({
      userId: PARENT_ID,
      action: 'location.created',
      entityType: 'location',
      entityId: LOCATION_ID,
      newValues: { slug: 'shadnagar' },
    });

    expect(raw.auditLog.create).toHaveBeenCalledWith({
      data: {
        userId: PARENT_ID,
        action: 'location.created',
        entityType: 'location',
        entityId: LOCATION_ID,
        newValues: { slug: 'shadnagar' },
        ipAddress: null,
        userAgent: null,
        requestId: null,
      },
    });
  });
});

describe('Prisma developer repository', () => {
  let fake: ReturnType<typeof createFakeDeveloperPrisma>;

  beforeEach(() => {
    fake = createFakeDeveloperPrisma();
  });

  it('lists active developers with filters, ordering and pagination', async () => {
    const repository = createPrismaDeveloperRepository(fake.client);
    const raw = fake.raw as unknown as {
      developer: {
        count: ReturnType<typeof vi.fn>;
        findMany: ReturnType<typeof vi.fn>;
      };
    };
    raw.developer.count.mockResolvedValueOnce(1);
    raw.developer.findMany.mockResolvedValueOnce([developerRow()]);

    const result = await repository.listDevelopers({
      q: 'sun',
      featured: true,
      page: 2,
      limit: 5,
    });

    const countArgs = raw.developer.count.mock.calls[0]?.[0] as { where: Record<string, unknown> };
    const findArgs = raw.developer.findMany.mock.calls[0]?.[0] as {
      where: Record<string, unknown>;
      orderBy: unknown;
      skip: number;
      take: number;
    };

    expect(countArgs.where).toEqual({
      deletedAt: null,
      isActive: true,
      isFeatured: true,
      OR: [{ name: { contains: 'sun' } }, { slug: { contains: 'sun' } }],
    });
    expect(findArgs.orderBy).toEqual([{ isFeatured: 'desc' }, { name: 'asc' }]);
    expect(findArgs.skip).toBe(5);
    expect(findArgs.take).toBe(5);
    expect(result).toMatchObject({ total: 1, page: 2, limit: 5 });
    expect(result.items[0]?.slug).toBe('sunrise-developers');

    raw.developer.count.mockResolvedValueOnce(0);
    raw.developer.findMany.mockResolvedValueOnce([]);
    await repository.listDevelopers({ page: 1, limit: 12 });
    expect(raw.developer.count.mock.calls[1]?.[0]).toEqual({
      where: { deletedAt: null, isActive: true },
    });
  });

  it('reads developers, checks slugs and creates and updates rows', async () => {
    const repository = createPrismaDeveloperRepository(fake.client);
    const raw = fake.raw as unknown as {
      developer: {
        findFirst: ReturnType<typeof vi.fn>;
        findUnique: ReturnType<typeof vi.fn>;
        create: ReturnType<typeof vi.fn>;
        update: ReturnType<typeof vi.fn>;
        updateMany: ReturnType<typeof vi.fn>;
      };
    };

    raw.developer.findFirst.mockResolvedValueOnce(developerRow());
    expect((await repository.findDeveloperById(DEVELOPER_ID))?.id).toBe(DEVELOPER_ID);
    expect(raw.developer.findFirst).toHaveBeenLastCalledWith({
      where: { id: DEVELOPER_ID, deletedAt: null },
    });

    raw.developer.findFirst.mockResolvedValueOnce(developerRow());
    expect((await repository.findDeveloperBySlug('sunrise-developers'))?.slug).toBe(
      'sunrise-developers',
    );
    expect(raw.developer.findFirst).toHaveBeenLastCalledWith({
      where: { slug: 'sunrise-developers', deletedAt: null, isActive: true },
    });

    raw.developer.findFirst.mockResolvedValueOnce(null);
    expect(await repository.findDeveloperBySlug('missing')).toBeNull();

    raw.developer.findUnique.mockResolvedValueOnce({ id: DEVELOPER_ID });
    expect(await repository.slugExists('sunrise-developers')).toBe(true);
    raw.developer.findUnique.mockResolvedValueOnce(null);
    expect(await repository.slugExists('free-slug')).toBe(false);

    raw.developer.create.mockResolvedValueOnce(developerRow());
    const created = await repository.createDeveloper({
      name: 'Sunrise Developers',
      slug: 'sunrise-developers',
      description: 'A Hyderabad developer of approved plotted layouts.',
      logoUrl: 'https://cdn.example.com/logo.png',
      coverImageUrl: null,
      websiteUrl: 'https://sunrise.example.com',
      email: 'hello@sunrise.example.com',
      phone: '+919876543210',
      foundedYear: 2005,
      headquarters: 'Hyderabad, Telangana',
      isFeatured: true,
      isActive: true,
      seoTitle: 'Sunrise Developers | LANDSADDA',
      seoDescription: 'Explore Sunrise Developers projects.',
    });
    expect(raw.developer.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        name: 'Sunrise Developers',
        slug: 'sunrise-developers',
        email: 'hello@sunrise.example.com',
        foundedYear: 2005,
        isFeatured: true,
        isActive: true,
      }),
    });
    expect(created.id).toBe(DEVELOPER_ID);

    raw.developer.update.mockResolvedValueOnce(
      developerRow({ name: 'Sunrise India', email: null, foundedYear: null, isFeatured: false }),
    );
    const updated = await repository.updateDeveloper(DEVELOPER_ID, {
      name: 'Sunrise India',
      email: null,
      foundedYear: null,
      isFeatured: false,
    });
    expect(raw.developer.update).toHaveBeenCalledWith({
      where: { id: DEVELOPER_ID },
      data: { name: 'Sunrise India', email: null, foundedYear: null, isFeatured: false },
    });
    expect(updated.name).toBe('Sunrise India');

    raw.developer.updateMany.mockResolvedValueOnce({ count: 1 });
    await repository.softDeleteDeveloper(DEVELOPER_ID, NOW);
    expect(raw.developer.updateMany).toHaveBeenCalledWith({
      where: { id: DEVELOPER_ID, deletedAt: null },
      data: { deletedAt: NOW, isActive: false },
    });
  });

  it('counts properties, writes audit logs and returns null for missing developers', async () => {
    const repository = createPrismaDeveloperRepository(fake.client);
    const raw = fake.raw as unknown as {
      developer: { findFirst: ReturnType<typeof vi.fn> };
      property: { count: ReturnType<typeof vi.fn> };
      auditLog: { create: ReturnType<typeof vi.fn> };
    };

    raw.developer.findFirst.mockResolvedValueOnce(null);
    expect(await repository.findDeveloperById('missing')).toBeNull();

    raw.property.count.mockResolvedValueOnce(4);
    expect(await repository.countProperties(DEVELOPER_ID)).toBe(4);
    expect(raw.property.count).toHaveBeenLastCalledWith({
      where: { developerId: DEVELOPER_ID, deletedAt: null },
    });

    raw.property.count.mockResolvedValueOnce(2);
    expect(await repository.countPublishedProperties(DEVELOPER_ID)).toBe(2);
    expect(raw.property.count).toHaveBeenLastCalledWith({
      where: { developerId: DEVELOPER_ID, status: 'PUBLISHED', deletedAt: null },
    });

    await repository.recordAuditLog({
      userId: null,
      action: 'developer.updated',
      entityType: 'developer',
      entityId: DEVELOPER_ID,
      newValues: { fields: ['name'] },
    });
    expect(raw.auditLog.create).toHaveBeenCalledWith({
      data: {
        userId: null,
        action: 'developer.updated',
        entityType: 'developer',
        entityId: DEVELOPER_ID,
        newValues: { fields: ['name'] },
        ipAddress: null,
        userAgent: null,
        requestId: null,
      },
    });
  });
});
