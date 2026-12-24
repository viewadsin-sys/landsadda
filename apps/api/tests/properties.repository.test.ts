import { Prisma, type PrismaClient } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createPrismaPropertyRepository } from '../src/modules/properties/properties.repository';
import type {
  CreatePropertyData,
  PropertyUpdateData,
} from '../src/modules/properties/properties.types';
import { AppError } from '../src/utils/app-error';

const TYPE_ID = '11111111-1111-4111-8111-111111111111';
const LOCATION_ID = '22222222-2222-4222-8222-222222222221';
const DEVELOPER_ID = '33333333-3333-4333-8333-333333333331';
const AMENITY_ID = '44444444-4444-4444-8444-444444444441';
const NULL_AMENITY_ID = '55555555-5555-4555-8555-555555555555';
const PROPERTY_ID = '66666666-6666-4666-8666-666666666661';
const ADMIN_ID = '77777777-7777-4777-8777-777777777771';
const AGENT_ID = '88888888-8888-4888-8888-888888888881';
const NOW = new Date('2026-06-01T10:00:00.000Z');

function buildPrismaRow(overrides: Record<string, unknown> = {}) {
  return {
    id: PROPERTY_ID,
    title: 'Gated Villa Plot in Shadnagar',
    slug: 'gated-villa-plot-in-shadnagar',
    description:
      'A 300 square yard DTCP approved villa plot in a gated layout with blacktop roads and clear title.',
    propertyTypeId: TYPE_ID,
    category: 'OPEN_PLOTS',
    listingType: 'SALE',
    price: new Prisma.Decimal('4500000.50'),
    pricePerSqYard: new Prisma.Decimal('15000.25'),
    area: new Prisma.Decimal('300.50'),
    areaUnit: 'SQ_YARD',
    locationId: LOCATION_ID,
    address: 'Survey 45, Kadthal Road, Shadnagar, Telangana',
    latitude: new Prisma.Decimal('17.0480000'),
    longitude: new Prisma.Decimal('78.3140000'),
    facing: 'EAST',
    approvalType: 'DTCP',
    reraNumber: 'P02400001234',
    developerId: DEVELOPER_ID,
    videoUrl: null,
    isFeatured: true,
    seoTitle: 'Villa Plot in Shadnagar | LANDSADDA',
    seoDescription: 'DTCP approved 300 sq yd villa plot in Shadnagar.',
    status: 'PUBLISHED',
    rejectionReason: null,
    submittedAt: NOW,
    approvedAt: NOW,
    rejectedAt: null,
    publishedAt: NOW,
    soldOrRentedAt: null,
    createdById: ADMIN_ID,
    assignedAgentId: AGENT_ID,
    deletedAt: null,
    createdAt: NOW,
    updatedAt: NOW,
    propertyType: { id: TYPE_ID, name: 'Open Plots', slug: 'open-plots' },
    location: { id: LOCATION_ID, name: 'Shadnagar', slug: 'shadnagar' },
    developer: { id: DEVELOPER_ID, name: 'Sunrise Developers', slug: 'sunrise-developers' },
    createdBy: { id: ADMIN_ID, name: 'Platform Admin' },
    assignedAgent: { id: AGENT_ID, name: 'Ravi Agent' },
    images: [
      {
        id: 'image-1',
        url: 'https://res.cloudinary.com/landsadda/image/upload/plot.jpg',
        cloudinaryPublicId: 'landsadda/plot',
        altText: 'Villa plot',
        caption: null,
        width: 1200,
        height: 800,
        isPrimary: true,
        sortOrder: 0,
      },
    ],
    specifications: [{ id: 'spec-1', name: 'Plot dimensions', value: '30 x 50 ft', sortOrder: 0 }],
    amenities: [
      {
        amenity: {
          id: AMENITY_ID,
          name: 'Gated Community',
          slug: 'gated-community',
          icon: 'shield-check',
        },
      },
    ],
    ...overrides,
  };
}

function validCreateData(overrides: Partial<CreatePropertyData> = {}): CreatePropertyData {
  return {
    title: 'Gated Villa Plot in Shadnagar',
    slug: 'gated-villa-plot-in-shadnagar',
    description:
      'A 300 square yard DTCP approved villa plot in a gated layout with blacktop roads and clear title.',
    propertyTypeId: TYPE_ID,
    listingType: 'SALE',
    price: 4500000.5,
    pricePerSqYard: 15000.25,
    area: 300.5,
    areaUnit: 'SQ_YARD',
    locationId: LOCATION_ID,
    address: 'Survey 45, Kadthal Road, Shadnagar, Telangana',
    latitude: 17.048,
    longitude: 78.314,
    facing: 'EAST',
    approvalType: 'DTCP',
    reraNumber: 'P02400001234',
    developerId: DEVELOPER_ID,
    videoUrl: null,
    isFeatured: false,
    seoTitle: 'Villa Plot in Shadnagar | LANDSADDA',
    seoDescription: 'DTCP approved 300 sq yd villa plot in Shadnagar.',
    createdById: ADMIN_ID,
    amenityIds: [AMENITY_ID],
    specifications: [{ name: 'Plot dimensions', value: '30 x 50 ft', sortOrder: 0 }],
    ...overrides,
  };
}

function createFakePrisma() {
  const property = {
    create: vi.fn(),
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    count: vi.fn(),
    findMany: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
    aggregate: vi.fn(),
  };
  const propertyType = { findFirst: vi.fn(), findMany: vi.fn() };
  const location = { findFirst: vi.fn(), findMany: vi.fn() };
  const developer = { findFirst: vi.fn() };
  const amenity = { count: vi.fn(), findMany: vi.fn() };
  const user = { findUnique: vi.fn() };
  const auditLog = { create: vi.fn() };

  const client = {
    property,
    propertyType,
    location,
    developer,
    amenity,
    user,
    auditLog,
    $transaction: vi.fn(),
  };

  client.$transaction.mockImplementation(async (arg: unknown) => {
    if (typeof arg === 'function') {
      return (arg as (tx: typeof client) => unknown)(client);
    }

    return Promise.all(arg as Promise<unknown>[]);
  });

  property.create.mockImplementation(async () => buildPrismaRow());
  property.update.mockImplementation(async () => buildPrismaRow());
  property.updateMany.mockResolvedValue({ count: 1 });
  propertyType.findFirst.mockResolvedValue({
    id: TYPE_ID,
    name: 'Open Plots',
    slug: 'open-plots',
    category: 'OPEN_PLOTS',
    isActive: true,
  });
  location.findFirst.mockResolvedValue({
    id: LOCATION_ID,
    name: 'Shadnagar',
    slug: 'shadnagar',
    isActive: true,
    deletedAt: null,
  });
  developer.findFirst.mockResolvedValue({
    id: DEVELOPER_ID,
    name: 'Sunrise Developers',
    slug: 'sunrise-developers',
    deletedAt: null,
  });
  amenity.count.mockResolvedValue(1);
  auditLog.create.mockResolvedValue({});

  return { client: client as unknown as PrismaClient, raw: client };
}

describe('Prisma property repository: createProperty', () => {
  let fake: ReturnType<typeof createFakePrisma>;

  beforeEach(() => {
    fake = createFakePrisma();
  });

  it('validates active relations and creates nested amenities and specifications', async () => {
    const repository = createPrismaPropertyRepository(fake.client);

    const record = await repository.createProperty(validCreateData());

    expect(fake.raw.propertyType.findFirst).toHaveBeenCalledWith({
      where: { id: TYPE_ID, isActive: true },
    });
    expect(fake.raw.location.findFirst).toHaveBeenCalledWith({
      where: { id: LOCATION_ID, isActive: true, deletedAt: null },
    });
    expect(fake.raw.developer.findFirst).toHaveBeenCalledWith({
      where: { id: DEVELOPER_ID, deletedAt: null },
    });
    expect(fake.raw.amenity.count).toHaveBeenCalledWith({
      where: { id: { in: [AMENITY_ID] }, isActive: true },
    });

    const createArgs = fake.raw.property.create.mock.calls[0]?.[0] as {
      data: Record<string, unknown>;
      include: Record<string, unknown>;
    };
    expect(createArgs.data).toMatchObject({
      title: 'Gated Villa Plot in Shadnagar',
      slug: 'gated-villa-plot-in-shadnagar',
      propertyTypeId: TYPE_ID,
      category: 'OPEN_PLOTS',
      listingType: 'SALE',
      price: 4500000.5,
      pricePerSqYard: 15000.25,
      area: 300.5,
      areaUnit: 'SQ_YARD',
      locationId: LOCATION_ID,
      latitude: 17.048,
      longitude: 78.314,
      facing: 'EAST',
      approvalType: 'DTCP',
      createdById: ADMIN_ID,
      amenities: { create: [{ amenityId: AMENITY_ID }] },
      specifications: {
        create: [{ name: 'Plot dimensions', value: '30 x 50 ft', sortOrder: 0 }],
      },
    });
    expect(createArgs.include).toHaveProperty('amenities');

    // Decimal values become numbers; nested relations are flattened.
    expect(record).toMatchObject({
      id: PROPERTY_ID,
      price: 4500000.5,
      pricePerSqYard: 15000.25,
      area: 300.5,
      latitude: 17.048,
      longitude: 78.314,
      category: 'OPEN_PLOTS',
      status: 'PUBLISHED',
      propertyType: { id: TYPE_ID, name: 'Open Plots', slug: 'open-plots' },
      location: { id: LOCATION_ID, name: 'Shadnagar' },
      developer: { id: DEVELOPER_ID, name: 'Sunrise Developers' },
      createdBy: { id: ADMIN_ID, name: 'Platform Admin' },
      assignedAgent: { id: AGENT_ID, name: 'Ravi Agent' },
      images: [
        expect.objectContaining({
          id: 'image-1',
          isPrimary: true,
          cloudinaryPublicId: 'landsadda/plot',
        }),
      ],
      specifications: [{ id: 'spec-1', name: 'Plot dimensions', value: '30 x 50 ft', sortOrder: 0 }],
      amenities: [
        { id: AMENITY_ID, name: 'Gated Community', slug: 'gated-community', icon: 'shield-check' },
      ],
      publishedAt: NOW,
      createdAt: NOW,
    });
  });

  it('maps nullable decimals and missing optional relations to null', async () => {
    fake.raw.property.create.mockResolvedValueOnce(
      buildPrismaRow({
        pricePerSqYard: null,
        latitude: null,
        longitude: null,
        facing: null,
        developerId: null,
        developer: null,
        createdBy: null,
        assignedAgentId: null,
        assignedAgent: null,
        publishedAt: null,
        images: [],
        specifications: [],
        amenities: [],
      }),
    );
    const repository = createPrismaPropertyRepository(fake.client);

    const record = await repository.createProperty(
      validCreateData({ developerId: null, pricePerSqYard: null, latitude: null, longitude: null }),
    );

    expect(fake.raw.developer.findFirst).not.toHaveBeenCalled();
    expect(record).toMatchObject({
      pricePerSqYard: null,
      latitude: null,
      longitude: null,
      facing: null,
      developerId: null,
      developer: null,
      createdBy: null,
      assignedAgent: null,
      publishedAt: null,
      images: [],
      specifications: [],
      amenities: [],
    });
  });

  it('rejects a missing or inactive property type before creating', async () => {
    fake.raw.propertyType.findFirst.mockResolvedValueOnce(null);
    const repository = createPrismaPropertyRepository(fake.client);

    await expect(repository.createProperty(validCreateData())).rejects.toMatchObject({
      code: 'INVALID_PROPERTY_TYPE',
      statusCode: 400,
    });
    expect(fake.raw.property.create).not.toHaveBeenCalled();
  });

  it('rejects an invalid location before checking other relations', async () => {
    fake.raw.location.findFirst.mockResolvedValueOnce(null);
    const repository = createPrismaPropertyRepository(fake.client);

    await expect(repository.createProperty(validCreateData())).rejects.toMatchObject({
      code: 'INVALID_LOCATION',
      statusCode: 400,
    });
    expect(fake.raw.property.create).not.toHaveBeenCalled();
  });

  it('rejects a missing developer', async () => {
    fake.raw.developer.findFirst.mockResolvedValueOnce(null);
    const repository = createPrismaPropertyRepository(fake.client);

    await expect(repository.createProperty(validCreateData())).rejects.toMatchObject({
      code: 'INVALID_DEVELOPER',
    });
    expect(fake.raw.property.create).not.toHaveBeenCalled();
  });

  it('rejects unknown amenities and skips the amenity query when none are given', async () => {
    const repository = createPrismaPropertyRepository(fake.client);

    fake.raw.amenity.count.mockResolvedValueOnce(0);
    await expect(
      repository.createProperty(validCreateData({ amenityIds: [AMENITY_ID] })),
    ).rejects.toMatchObject({ code: 'INVALID_AMENITY' });
    expect(fake.raw.property.create).not.toHaveBeenCalled();

    fake.raw.amenity.count.mockClear();
    await repository.createProperty(validCreateData({ amenityIds: [] }));
    expect(fake.raw.amenity.count).not.toHaveBeenCalled();
  });

  it('surfaces errors as AppError instances', async () => {
    fake.raw.propertyType.findFirst.mockResolvedValueOnce(null);
    const repository = createPrismaPropertyRepository(fake.client);

    await expect(repository.createProperty(validCreateData())).rejects.toBeInstanceOf(AppError);
  });
});

describe('Prisma property repository: reads and lists', () => {
  let fake: ReturnType<typeof createFakePrisma>;

  beforeEach(() => {
    fake = createFakePrisma();
  });

  it('finds by id and slug with soft-delete filtering', async () => {
    const repository = createPrismaPropertyRepository(fake.client);

    fake.raw.property.findFirst.mockResolvedValueOnce(null);
    expect(await repository.findPropertyById(PROPERTY_ID)).toBeNull();
    expect(fake.raw.property.findFirst).toHaveBeenLastCalledWith(
      expect.objectContaining({ where: { id: PROPERTY_ID, deletedAt: null } }),
    );

    fake.raw.property.findFirst.mockResolvedValueOnce(buildPrismaRow());
    const found = await repository.findPropertyById(PROPERTY_ID);
    expect(found?.id).toBe(PROPERTY_ID);
    expect(found?.price).toBe(4500000.5);

    fake.raw.property.findFirst.mockResolvedValueOnce(buildPrismaRow());
    const bySlug = await repository.findPropertyBySlug('gated-villa-plot-in-shadnagar');
    expect(bySlug?.slug).toBe('gated-villa-plot-in-shadnagar');
    expect(fake.raw.property.findFirst).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: { slug: 'gated-villa-plot-in-shadnagar', deletedAt: null },
      }),
    );
  });

  it('checks slug uniqueness with findUnique', async () => {
    const repository = createPrismaPropertyRepository(fake.client);

    fake.raw.property.findUnique.mockResolvedValueOnce({ id: PROPERTY_ID });
    expect(await repository.slugExists('gated-villa-plot-in-shadnagar')).toBe(true);

    fake.raw.property.findUnique.mockResolvedValueOnce(null);
    expect(await repository.slugExists('free-slug')).toBe(false);
  });

  it('builds filters, ordering and pagination for listProperties', async () => {
    const repository = createPrismaPropertyRepository(fake.client);
    fake.raw.property.count.mockResolvedValueOnce(7);
    fake.raw.property.findMany.mockResolvedValueOnce([
      buildPrismaRow(),
      buildPrismaRow({ id: 'second', slug: 'second-property' }),
    ]);

    const result = await repository.listProperties({
      q: 'shadnagar',
      category: 'OPEN_PLOTS',
      listingType: 'SALE',
      propertyTypeId: TYPE_ID,
      locationId: LOCATION_ID,
      minPrice: 1000000,
      maxPrice: 5000000,
      minArea: 100,
      maxArea: 500,
      facing: 'EAST',
      approvalType: 'DTCP',
      status: 'PUBLISHED',
      featured: true,
      sort: 'price_asc',
      page: 2,
      limit: 5,
    });

    const countArgs = fake.raw.property.count.mock.calls[0]?.[0] as { where: Record<string, unknown> };
    const findArgs = fake.raw.property.findMany.mock.calls[0]?.[0] as {
      where: Record<string, unknown>;
      orderBy: unknown;
      skip: number;
      take: number;
    };

    expect(countArgs.where).toMatchObject({
      deletedAt: null,
      status: 'PUBLISHED',
      category: 'OPEN_PLOTS',
      listingType: 'SALE',
      propertyTypeId: TYPE_ID,
      locationId: LOCATION_ID,
      facing: 'EAST',
      approvalType: 'DTCP',
      isFeatured: true,
      price: { gte: 1000000, lte: 5000000 },
      area: { gte: 100, lte: 500 },
      OR: [
        { title: { contains: 'shadnagar' } },
        { address: { contains: 'shadnagar' } },
        { description: { contains: 'shadnagar' } },
        { location: { name: { contains: 'shadnagar' } } },
        { developer: { name: { contains: 'shadnagar' } } },
        { propertyType: { name: { contains: 'shadnagar' } } },
      ],
    });
    expect(findArgs.orderBy).toEqual([{ price: 'asc' }, { createdAt: 'desc' }]);
    expect(findArgs.skip).toBe(5);
    expect(findArgs.take).toBe(5);

    expect(result).toMatchObject({ total: 7, page: 2, limit: 5 });
    expect(result.items).toHaveLength(2);
    expect(result.items[1]?.slug).toBe('second-property');
  });

  it('uses default newest ordering and omits absent filters', async () => {
    const repository = createPrismaPropertyRepository(fake.client);
    fake.raw.property.count.mockResolvedValueOnce(0);
    fake.raw.property.findMany.mockResolvedValueOnce([]);

    const result = await repository.listProperties({
      status: 'PUBLISHED',
      sort: 'newest',
      page: 1,
      limit: 12,
    });

    const countArgs = fake.raw.property.count.mock.calls[0]?.[0] as { where: Record<string, unknown> };
    const findArgs = fake.raw.property.findMany.mock.calls[0]?.[0] as {
      orderBy: unknown;
      skip: number;
      take: number;
    };

    expect(countArgs.where).toEqual({ deletedAt: null, status: 'PUBLISHED' });
    expect(findArgs.orderBy).toEqual([{ createdAt: 'desc' }, { createdAt: 'desc' }]);
    expect(findArgs.skip).toBe(0);
    expect(findArgs.take).toBe(12);
    expect(result.items).toEqual([]);
  });

  it('builds subtree location, developer, amenity and multi-word search filters', async () => {
    const repository = createPrismaPropertyRepository(fake.client);
    fake.raw.property.count.mockResolvedValueOnce(0);
    fake.raw.property.findMany.mockResolvedValueOnce([]);

    await repository.listProperties({
      q: 'gated shadnagar',
      locationIds: [LOCATION_ID, '22222222-2222-4222-8222-222222222222'],
      developerId: DEVELOPER_ID,
      amenityIds: [AMENITY_ID, NULL_AMENITY_ID],
      status: 'PUBLISHED',
      sort: 'oldest',
      page: 1,
      limit: 12,
    });

    const countArgs = fake.raw.property.count.mock.calls[0]?.[0] as { where: Record<string, unknown> };
    const findArgs = fake.raw.property.findMany.mock.calls[0]?.[0] as { orderBy: unknown };
    const term = (word: string) => [
      { title: { contains: word } },
      { address: { contains: word } },
      { description: { contains: word } },
      { location: { name: { contains: word } } },
      { developer: { name: { contains: word } } },
      { propertyType: { name: { contains: word } } },
    ];

    expect(countArgs.where.locationId).toEqual({
      in: [LOCATION_ID, '22222222-2222-4222-8222-222222222222'],
    });
    expect(countArgs.where.developerId).toBe(DEVELOPER_ID);
    expect(countArgs.where.AND).toEqual([
      { OR: term('gated') },
      { OR: term('shadnagar') },
      { amenities: { some: { amenityId: AMENITY_ID } } },
      { amenities: { some: { amenityId: NULL_AMENITY_ID } } },
    ]);
    expect(findArgs.orderBy).toEqual([{ createdAt: 'asc' }, { createdAt: 'desc' }]);
  });

  it.each([
    ['oldest', { createdAt: 'asc' }],
    ['price_desc', { price: 'desc' }],
    ['area_asc', { area: 'asc' }],
    ['area_desc', { area: 'desc' }],
    ['price_per_sq_yard_asc', { pricePerSqYard: 'asc' }],
    ['price_per_sq_yard_desc', { pricePerSqYard: 'desc' }],
  ] as const)('maps sort %s to the right orderBy', async (sort, expected) => {
    const repository = createPrismaPropertyRepository(fake.client);
    fake.raw.property.count.mockResolvedValueOnce(0);
    fake.raw.property.findMany.mockResolvedValueOnce([]);

    await repository.listProperties({ status: 'PUBLISHED', sort, page: 1, limit: 12 });

    const findArgs = fake.raw.property.findMany.mock.calls[0]?.[0] as { orderBy: unknown };
    expect(findArgs.orderBy).toEqual([expected, { createdAt: 'desc' }]);
  });

  it('resolves type, location subtree, developer and amenity slugs', async () => {
    const repository = createPrismaPropertyRepository(fake.client);
    const raw = fake.raw as unknown as {
      propertyType: { findFirst: ReturnType<typeof vi.fn>; findMany: ReturnType<typeof vi.fn> };
      location: { findFirst: ReturnType<typeof vi.fn>; findMany: ReturnType<typeof vi.fn> };
      developer: { findFirst: ReturnType<typeof vi.fn> };
      amenity: { findMany: ReturnType<typeof vi.fn> };
    };

    raw.propertyType.findFirst.mockResolvedValueOnce({
      id: TYPE_ID,
      name: 'Open Plots',
      slug: 'open-plots',
      category: 'OPEN_PLOTS',
      isActive: true,
    });
    expect(await repository.findPropertyTypeBySlug('open-plots')).toMatchObject({
      id: TYPE_ID,
      category: 'OPEN_PLOTS',
    });
    expect(raw.propertyType.findFirst).toHaveBeenLastCalledWith({
      where: { slug: 'open-plots', isActive: true },
    });

    raw.propertyType.findFirst.mockResolvedValueOnce(null);
    expect(await repository.findPropertyTypeBySlug('castles')).toBeNull();

    raw.location.findFirst.mockResolvedValueOnce({ id: 'loc-root' });
    raw.location.findMany.mockResolvedValueOnce([
      { id: 'loc-root', parentId: null },
      { id: 'loc-child', parentId: 'loc-root' },
      { id: 'loc-grandchild', parentId: 'loc-child' },
      { id: 'loc-other', parentId: 'elsewhere' },
    ]);
    expect(await repository.findLocationIdsBySlug('shadnagar')).toEqual([
      'loc-root',
      'loc-child',
      'loc-grandchild',
    ]);
    expect(raw.location.findFirst).toHaveBeenLastCalledWith({
      where: { slug: 'shadnagar', isActive: true, deletedAt: null },
      select: { id: true },
    });
    expect(raw.location.findMany).toHaveBeenLastCalledWith({
      where: { isActive: true, deletedAt: null },
      select: { id: true, parentId: true },
    });

    raw.location.findFirst.mockResolvedValueOnce(null);
    expect(await repository.findLocationIdsBySlug('atlantis')).toBeNull();

    raw.developer.findFirst.mockResolvedValueOnce({ id: DEVELOPER_ID });
    expect(await repository.findDeveloperIdBySlug('sunrise-developers')).toBe(DEVELOPER_ID);
    expect(raw.developer.findFirst).toHaveBeenLastCalledWith({
      where: { slug: 'sunrise-developers', isActive: true, deletedAt: null },
      select: { id: true },
    });
    raw.developer.findFirst.mockResolvedValueOnce(null);
    expect(await repository.findDeveloperIdBySlug('nobody')).toBeNull();

    raw.amenity.findMany.mockResolvedValueOnce([{ id: AMENITY_ID }]);
    expect(await repository.findAmenityIdsBySlugs(['gated-community', 'gated-community'])).toEqual([
      AMENITY_ID,
    ]);
    expect(raw.amenity.findMany).toHaveBeenLastCalledWith({
      where: { slug: { in: ['gated-community'] }, isActive: true },
      select: { id: true },
    });

    raw.amenity.findMany.mockResolvedValueOnce([{ id: AMENITY_ID }]);
    expect(await repository.findAmenityIdsBySlugs(['gated-community', 'unknown'])).toBeNull();

    const amenityCalls = raw.amenity.findMany.mock.calls.length;
    expect(await repository.findAmenityIdsBySlugs([])).toEqual([]);
    expect(raw.amenity.findMany.mock.calls.length).toBe(amenityCalls);
  });

  it('lists filter metadata and published price and area ranges', async () => {
    const repository = createPrismaPropertyRepository(fake.client);
    const raw = fake.raw as unknown as {
      propertyType: { findMany: ReturnType<typeof vi.fn> };
      amenity: { findMany: ReturnType<typeof vi.fn> };
      property: { aggregate: ReturnType<typeof vi.fn> };
    };

    raw.propertyType.findMany.mockResolvedValueOnce([
      {
        id: TYPE_ID,
        name: 'Open Plots',
        slug: 'open-plots',
        category: 'OPEN_PLOTS',
        isActive: true,
      },
    ]);
    expect(await repository.listPropertyTypes()).toEqual([
      {
        id: TYPE_ID,
        name: 'Open Plots',
        slug: 'open-plots',
        category: 'OPEN_PLOTS',
        isActive: true,
      },
    ]);
    expect(raw.propertyType.findMany).toHaveBeenLastCalledWith({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });

    raw.amenity.findMany.mockResolvedValueOnce([
      {
        id: AMENITY_ID,
        name: 'Gated Community',
        slug: 'gated-community',
        icon: 'shield-check',
        category: 'Security',
        isActive: true,
      },
    ]);
    expect(await repository.listAmenities()).toEqual([
      {
        id: AMENITY_ID,
        name: 'Gated Community',
        slug: 'gated-community',
        icon: 'shield-check',
        category: 'Security',
        isActive: true,
      },
    ]);

    raw.property.aggregate.mockResolvedValueOnce({
      _min: { price: new Prisma.Decimal('3000000.00'), area: new Prisma.Decimal('300.00') },
      _max: { price: new Prisma.Decimal('9500000.00'), area: new Prisma.Decimal('1200.00') },
    });
    expect(await repository.getPublishedRanges()).toEqual({
      minPrice: 3000000,
      maxPrice: 9500000,
      minArea: 300,
      maxArea: 1200,
    });
    expect(raw.property.aggregate).toHaveBeenLastCalledWith({
      where: { deletedAt: null, status: 'PUBLISHED' },
      _min: { price: true, area: true },
      _max: { price: true, area: true },
    });

    raw.property.aggregate.mockResolvedValueOnce({
      _min: { price: null, area: null },
      _max: { price: null, area: null },
    });
    expect(await repository.getPublishedRanges()).toBeNull();
  });
});

describe('Prisma property repository: updates, deletion and helpers', () => {
  let fake: ReturnType<typeof createFakePrisma>;

  beforeEach(() => {
    fake = createFakePrisma();
  });

  it('returns PROPERTY_NOT_FOUND when the property is missing or deleted', async () => {
    fake.raw.property.findFirst.mockResolvedValueOnce(null);
    const repository = createPrismaPropertyRepository(fake.client);

    await expect(
      repository.updateProperty(PROPERTY_ID, { title: 'New title' }),
    ).rejects.toMatchObject({ code: 'PROPERTY_NOT_FOUND', statusCode: 404 });
    expect(fake.raw.property.update).not.toHaveBeenCalled();
  });

  it('maps scalar updates, relations and nested replacements into Prisma input', async () => {
    fake.raw.property.findFirst.mockResolvedValueOnce(buildPrismaRow());
    const repository = createPrismaPropertyRepository(fake.client);

    const data: PropertyUpdateData = {
      title: 'Updated title',
      description: 'An updated description with more than twenty characters.',
      propertyTypeId: TYPE_ID,
      listingType: 'RENT',
      price: 12000,
      pricePerSqYard: null,
      area: 1500,
      areaUnit: 'SQ_FT',
      locationId: LOCATION_ID,
      address: 'New address, Hyderabad, Telangana',
      latitude: null,
      longitude: null,
      facing: null,
      approvalType: 'HMDA',
      reraNumber: null,
      developerId: null,
      videoUrl: null,
      isFeatured: true,
      seoTitle: null,
      seoDescription: null,
      amenityIds: [AMENITY_ID],
      specifications: [{ name: 'Bedrooms', value: '3', sortOrder: 0 }],
      status: 'PENDING_APPROVAL',
      rejectionReason: null,
      submittedAt: NOW,
      soldOrRentedAt: null,
      assignedAgentId: AGENT_ID,
    };

    await repository.updateProperty(PROPERTY_ID, data);

    const updateArgs = fake.raw.property.update.mock.calls[0]?.[0] as {
      where: { id: string };
      data: Record<string, unknown>;
    };

    expect(updateArgs.where).toEqual({ id: PROPERTY_ID });
    expect(updateArgs.data).toMatchObject({
      title: 'Updated title',
      description: 'An updated description with more than twenty characters.',
      listingType: 'RENT',
      price: 12000,
      pricePerSqYard: null,
      area: 1500,
      areaUnit: 'SQ_FT',
      address: 'New address, Hyderabad, Telangana',
      latitude: null,
      longitude: null,
      facing: null,
      approvalType: 'HMDA',
      reraNumber: null,
      videoUrl: null,
      isFeatured: true,
      seoTitle: null,
      seoDescription: null,
      status: 'PENDING_APPROVAL',
      rejectionReason: null,
      submittedAt: NOW,
      soldOrRentedAt: null,
      category: 'OPEN_PLOTS',
      propertyType: { connect: { id: TYPE_ID } },
      location: { connect: { id: LOCATION_ID } },
      developer: { disconnect: true },
      assignedAgent: { connect: { id: AGENT_ID } },
      amenities: { deleteMany: {}, create: [{ amenityId: AMENITY_ID }] },
      specifications: {
        deleteMany: {},
        create: [{ name: 'Bedrooms', value: '3', sortOrder: 0 }],
      },
    });
  });

  it('connects a developer, disconnects an agent and allows empty relation lists', async () => {
    fake.raw.property.findFirst.mockResolvedValueOnce(buildPrismaRow());
    const repository = createPrismaPropertyRepository(fake.client);

    await repository.updateProperty(PROPERTY_ID, {
      developerId: DEVELOPER_ID,
      assignedAgentId: null,
      amenityIds: [],
      specifications: [],
    });

    const updateArgs = fake.raw.property.update.mock.calls[0]?.[0] as {
      data: Record<string, unknown>;
    };
    expect(updateArgs.data).toMatchObject({
      developer: { connect: { id: DEVELOPER_ID } },
      assignedAgent: { disconnect: true },
      amenities: { deleteMany: {}, create: [] },
      specifications: { deleteMany: {}, create: [] },
    });
    expect(fake.raw.amenity.count).not.toHaveBeenCalled();
  });

  it('does not touch unrelated fields or relations when they are omitted', async () => {
    fake.raw.property.findFirst.mockResolvedValueOnce(buildPrismaRow());
    const repository = createPrismaPropertyRepository(fake.client);

    await repository.updateProperty(PROPERTY_ID, { price: 5000000 });

    const updateArgs = fake.raw.property.update.mock.calls[0]?.[0] as {
      data: Record<string, unknown>;
    };
    expect(updateArgs.data).toEqual({ price: 5000000 });
    expect(fake.raw.propertyType.findFirst).not.toHaveBeenCalled();
    expect(fake.raw.location.findFirst).not.toHaveBeenCalled();
    expect(fake.raw.developer.findFirst).not.toHaveBeenCalled();
    expect(fake.raw.amenity.count).not.toHaveBeenCalled();
  });

  it('validates relation changes during update', async () => {
    const repository = createPrismaPropertyRepository(fake.client);

    fake.raw.property.findFirst.mockResolvedValueOnce(buildPrismaRow());
    fake.raw.propertyType.findFirst.mockResolvedValueOnce(null);
    await expect(
      repository.updateProperty(PROPERTY_ID, {
        propertyTypeId: '99999999-9999-4999-8999-999999999999',
      }),
    ).rejects.toMatchObject({ code: 'INVALID_PROPERTY_TYPE' });
    expect(fake.raw.property.update).not.toHaveBeenCalled();

    fake.raw.property.findFirst.mockResolvedValueOnce(buildPrismaRow());
    fake.raw.location.findFirst.mockResolvedValueOnce(null);
    await expect(
      repository.updateProperty(PROPERTY_ID, {
        locationId: '99999999-9999-4999-8999-999999999999',
      }),
    ).rejects.toMatchObject({ code: 'INVALID_LOCATION' });

    fake.raw.property.findFirst.mockResolvedValueOnce(buildPrismaRow());
    fake.raw.developer.findFirst.mockResolvedValueOnce(null);
    await expect(
      repository.updateProperty(PROPERTY_ID, {
        developerId: '99999999-9999-4999-8999-999999999999',
      }),
    ).rejects.toMatchObject({ code: 'INVALID_DEVELOPER' });

    fake.raw.property.findFirst.mockResolvedValueOnce(buildPrismaRow());
    fake.raw.amenity.count.mockResolvedValueOnce(0);
    await expect(
      repository.updateProperty(PROPERTY_ID, { amenityIds: [NULL_AMENITY_ID] }),
    ).rejects.toMatchObject({ code: 'INVALID_AMENITY' });
    expect(fake.raw.property.update).not.toHaveBeenCalled();
  });

  it('soft deletes with a null-deleted filter', async () => {
    const repository = createPrismaPropertyRepository(fake.client);
    const deletedAt = new Date('2026-07-01T00:00:00.000Z');

    await repository.softDeleteProperty(PROPERTY_ID, deletedAt);

    expect(fake.raw.property.updateMany).toHaveBeenCalledWith({
      where: { id: PROPERTY_ID, deletedAt: null },
      data: { deletedAt },
    });
  });

  it('returns assignable users with role slugs and null for unknown users', async () => {
    const repository = createPrismaPropertyRepository(fake.client);

    fake.raw.user.findUnique.mockResolvedValueOnce({
      id: AGENT_ID,
      name: 'Ravi Agent',
      email: 'ravi@example.com',
      status: 'ACTIVE',
      deletedAt: null,
      roles: [{ role: { slug: 'agent' } }, { role: { slug: 'user' } }],
    });
    const agent = await repository.findUserForAssignment(AGENT_ID);
    expect(agent).toEqual({
      id: AGENT_ID,
      name: 'Ravi Agent',
      email: 'ravi@example.com',
      status: 'ACTIVE',
      deletedAt: null,
      roles: ['agent', 'user'],
    });

    fake.raw.user.findUnique.mockResolvedValueOnce(null);
    expect(await repository.findUserForAssignment('missing')).toBeNull();
  });

  it('writes audit log entries with optional values preserved', async () => {
    const repository = createPrismaPropertyRepository(fake.client);

    await repository.recordAuditLog({
      userId: ADMIN_ID,
      action: 'property.created',
      entityType: 'property',
      entityId: PROPERTY_ID,
      newValues: { status: 'DRAFT' },
      ipAddress: '127.0.0.1',
      userAgent: 'vitest',
      requestId: 'req-1',
    });

    expect(fake.raw.auditLog.create).toHaveBeenCalledWith({
      data: {
        userId: ADMIN_ID,
        action: 'property.created',
        entityType: 'property',
        entityId: PROPERTY_ID,
        newValues: { status: 'DRAFT' },
        ipAddress: '127.0.0.1',
        userAgent: 'vitest',
        requestId: 'req-1',
      },
    });

    await repository.recordAuditLog({
      userId: null,
      action: 'property.updated',
      entityType: 'property',
      entityId: null,
    });

    expect(fake.raw.auditLog.create).toHaveBeenLastCalledWith({
      data: {
        userId: null,
        action: 'property.updated',
        entityType: 'property',
        entityId: null,
        newValues: undefined,
        ipAddress: null,
        userAgent: null,
        requestId: null,
      },
    });
  });
});
