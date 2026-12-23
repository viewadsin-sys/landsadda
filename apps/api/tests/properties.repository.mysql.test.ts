import { randomUUID } from 'node:crypto';
import { Prisma, PrismaClient } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPrismaPropertyRepository } from '../src/modules/properties/properties.repository';
import type { CreatePropertyData } from '../src/modules/properties/properties.types';

/**
 * Live MySQL integration test for the Prisma property repository.
 *
 * Skipped unless MYSQL_TEST_DATABASE_URL points at a migrated, seeded MySQL
 * database. Run:
 *   MYSQL_TEST_DATABASE_URL=mysql://user:pass@127.0.0.1:3306/landsadda_test \
 *     pnpm --filter @landsadda/api test:mysql
 */
const databaseUrl = process.env.MYSQL_TEST_DATABASE_URL;
const describeMysql = databaseUrl ? describe : describe.skip;

describeMysql('Prisma property repository against MySQL', () => {
  const suffix = randomUUID().slice(0, 8);
  const prisma = new PrismaClient({
    datasources: { db: { url: databaseUrl ?? '' } },
  });
  const repository = createPrismaPropertyRepository(prisma);

  const ids = {
    userId: randomUUID(),
    agentId: randomUUID(),
    roleId: randomUUID(),
    propertyTypeId: randomUUID(),
    locationId: randomUUID(),
    developerId: randomUUID(),
    amenityOneId: randomUUID(),
    amenityTwoId: randomUUID(),
  };
  const auditRequestId = `it-${suffix}`;

  beforeAll(async () => {
    await prisma.user.createMany({
      data: [
        {
          id: ids.userId,
          name: 'Integration Admin',
          email: `it-admin-${suffix}@example.com`,
          passwordHash: 'not-used-in-this-test',
        },
        {
          id: ids.agentId,
          name: 'Integration Agent',
          email: `it-agent-${suffix}@example.com`,
          passwordHash: 'not-used-in-this-test',
        },
      ],
    });
    await prisma.role.create({
      data: {
        id: ids.roleId,
        name: `IT Agent ${suffix}`,
        slug: `it-agent-${suffix}`,
        permissions: ['properties.read.assigned', 'properties.update.assigned'],
      },
    });
    await prisma.userRole.create({
      data: { userId: ids.agentId, roleId: ids.roleId },
    });
    await prisma.propertyType.create({
      data: {
        id: ids.propertyTypeId,
        name: `IT Open Plots ${suffix}`,
        slug: `it-open-plots-${suffix}`,
        category: 'OPEN_PLOTS',
      },
    });
    await prisma.location.create({
      data: {
        id: ids.locationId,
        name: `IT Shadnagar ${suffix}`,
        slug: `it-shadnagar-${suffix}`,
        type: 'MANDAL',
      },
    });
    await prisma.developer.create({
      data: {
        id: ids.developerId,
        name: `IT Developer ${suffix}`,
        slug: `it-developer-${suffix}`,
      },
    });
    await prisma.amenity.createMany({
      data: [
        {
          id: ids.amenityOneId,
          name: `IT Gated ${suffix}`,
          slug: `it-gated-${suffix}`,
        },
        {
          id: ids.amenityTwoId,
          name: `IT Water ${suffix}`,
          slug: `it-water-${suffix}`,
        },
      ],
    });
  });

  afterAll(async () => {
    await prisma.auditLog.deleteMany({ where: { requestId: auditRequestId } });
    await prisma.property.deleteMany({
      where: { createdById: ids.userId },
    });
    await prisma.userRole.deleteMany({ where: { userId: ids.agentId } });
    await prisma.role.deleteMany({ where: { id: ids.roleId } });
    await prisma.user.deleteMany({ where: { id: { in: [ids.userId, ids.agentId] } } });
    await prisma.propertyType.deleteMany({ where: { id: ids.propertyTypeId } });
    await prisma.location.deleteMany({ where: { id: ids.locationId } });
    await prisma.developer.deleteMany({ where: { id: ids.developerId } });
    await prisma.amenity.deleteMany({
      where: { id: { in: [ids.amenityOneId, ids.amenityTwoId] } },
    });
    await prisma.$disconnect();
  });

  function createInput(overrides: Partial<CreatePropertyData> = {}): CreatePropertyData {
    return {
      title: `IT Garden Plot ${suffix}`,
      slug: `it-garden-plot-${suffix}`,
      description:
        'A real MySQL integration test property with a clear title, DTCP approval and gated layout.',
      propertyTypeId: ids.propertyTypeId,
      listingType: 'SALE',
      price: 4321000.5,
      pricePerSqYard: 14403.35,
      area: 300.25,
      areaUnit: 'SQ_YARD',
      locationId: ids.locationId,
      address: 'Survey 12, IT Test Road, Shadnagar, Telangana',
      latitude: 17.0481234,
      longitude: 78.3141234,
      facing: 'EAST',
      approvalType: 'DTCP',
      reraNumber: 'P02400009999',
      developerId: ids.developerId,
      videoUrl: null,
      isFeatured: false,
      seoTitle: 'IT Garden Plot | LANDSADDA',
      seoDescription: 'DTCP approved plot for the MySQL integration test.',
      createdById: ids.userId,
      amenityIds: [ids.amenityOneId, ids.amenityTwoId],
      specifications: [
        { name: 'Plot dimensions', value: '30 x 50 ft', sortOrder: 0 },
        { name: 'Road width', value: '40 ft', sortOrder: 1 },
      ],
      ...overrides,
    };
  }

  it('creates, reads, updates, lists and soft deletes a property with real SQL', async () => {
    expect(await repository.slugExists(createInput().slug)).toBe(false);

    const created = await repository.createProperty(createInput());

    // Decimal columns come back as numbers with exact values preserved.
    expect(created).toMatchObject({
      title: `IT Garden Plot ${suffix}`,
      slug: `it-garden-plot-${suffix}`,
      category: 'OPEN_PLOTS',
      listingType: 'SALE',
      status: 'DRAFT',
      price: 4321000.5,
      pricePerSqYard: 14403.35,
      area: 300.25,
      areaUnit: 'SQ_YARD',
      latitude: 17.0481234,
      longitude: 78.3141234,
      facing: 'EAST',
      approvalType: 'DTCP',
      reraNumber: 'P02400009999',
      createdById: ids.userId,
      createdBy: { id: ids.userId, name: 'Integration Admin' },
      propertyType: { id: ids.propertyTypeId, name: `IT Open Plots ${suffix}` },
      location: { id: ids.locationId },
      developer: { id: ids.developerId },
      assignedAgent: null,
    });
    expect(created.amenities.map((amenity) => amenity.id).sort()).toEqual(
      [ids.amenityOneId, ids.amenityTwoId].sort(),
    );
    expect(created.specifications).toMatchObject([
      { name: 'Plot dimensions', value: '30 x 50 ft', sortOrder: 0 },
      { name: 'Road width', value: '40 ft', sortOrder: 1 },
    ]);

    // The row and join tables were really written.
    const storedRow = await prisma.property.findUniqueOrThrow({
      where: { id: created.id },
    });
    expect(Number(storedRow.price)).toBe(4321000.5);
    expect(
      await prisma.propertyAmenity.count({ where: { propertyId: created.id } }),
    ).toBe(2);
    expect(
      await prisma.propertySpecification.count({ where: { propertyId: created.id } }),
    ).toBe(2);

    expect(await repository.slugExists(created.slug)).toBe(true);
    expect(await repository.findPropertyBySlug(created.slug)).toMatchObject({ id: created.id });
    expect(await repository.findPropertyById(created.id)).toMatchObject({ id: created.id });

    // Assignable user lookup includes role slugs from the join table.
    const agent = await repository.findUserForAssignment(ids.agentId);
    expect(agent).toMatchObject({
      id: ids.agentId,
      status: 'ACTIVE',
      roles: [`it-agent-${suffix}`],
    });

    // Update: scalar fields, category mirror, relations, nested replacements,
    // workflow timestamps and agent assignment.
    const updated = await repository.updateProperty(created.id, {
      title: `IT Updated Plot ${suffix}`,
      listingType: 'RENT',
      price: 25000,
      pricePerSqYard: null,
      developerId: null,
      amenityIds: [ids.amenityTwoId],
      specifications: [{ name: 'Bedrooms', value: '3', sortOrder: 0 }],
      status: 'PUBLISHED',
      publishedAt: new Date('2026-06-01T10:00:00.000Z'),
      assignedAgentId: ids.agentId,
    });

    expect(updated).toMatchObject({
      title: `IT Updated Plot ${suffix}`,
      listingType: 'RENT',
      price: 25000,
      pricePerSqYard: null,
      developerId: null,
      developer: null,
      status: 'PUBLISHED',
      assignedAgentId: ids.agentId,
      assignedAgent: { id: ids.agentId, name: 'Integration Agent' },
    });
    expect(updated.amenities.map((amenity) => amenity.id)).toEqual([ids.amenityTwoId]);
    expect(updated.specifications).toMatchObject([
      { name: 'Bedrooms', value: '3', sortOrder: 0 },
    ]);
    expect(
      await prisma.propertyAmenity.count({ where: { propertyId: created.id } }),
    ).toBe(1);

    // A second published property lets list filters and pagination run against real SQL.
    const second = await repository.createProperty(
      createInput({
        title: `IT Lake View Plot ${suffix}`,
        slug: `it-lake-view-plot-${suffix}`,
        price: 9000000,
        area: 500,
        amenityIds: [],
        specifications: [],
        developerId: null,
        latitude: null,
        longitude: null,
        facing: null,
      }),
    );
    await repository.updateProperty(second.id, {
      status: 'PUBLISHED',
      publishedAt: new Date('2026-06-02T10:00:00.000Z'),
    });

    const filtered = await repository.listProperties({
      q: suffix,
      status: 'PUBLISHED',
      listingType: 'RENT',
      minPrice: 20000,
      maxPrice: 30000,
      minArea: 100,
      maxArea: 400,
      sort: 'price_asc',
      page: 1,
      limit: 12,
    });
    expect(filtered.total).toBe(1);
    expect(filtered.items[0]).toMatchObject({ id: created.id, price: 25000 });

    const sorted = await repository.listProperties({
      q: suffix,
      status: 'PUBLISHED',
      sort: 'price_asc',
      page: 1,
      limit: 1,
    });
    expect(sorted.total).toBe(2);
    expect(sorted.items).toHaveLength(1);
    expect(sorted.items[0]?.price).toBe(25000);

    const pageTwo = await repository.listProperties({
      q: suffix,
      status: 'PUBLISHED',
      sort: 'price_asc',
      page: 2,
      limit: 1,
    });
    expect(pageTwo.items[0]?.price).toBe(9000000);

    const secondPage = await repository.listProperties({
      q: suffix,
      status: 'PUBLISHED',
      sort: 'newest',
      page: 1,
      limit: 12,
    });
    expect(secondPage.total).toBe(2);
    expect(secondPage.items[0]?.id).toBe(second.id);

    // Audit log insert works.
    await repository.recordAuditLog({
      userId: ids.userId,
      action: 'property.integration_tested',
      entityType: 'property',
      entityId: created.id,
      newValues: { status: 'PUBLISHED' },
      ipAddress: '127.0.0.1',
      userAgent: 'vitest-mysql',
      requestId: auditRequestId,
    });
    expect(
      await prisma.auditLog.count({ where: { requestId: auditRequestId } }),
    ).toBe(1);

    // Soft delete hides the row from every find path.
    await repository.softDeleteProperty(created.id, new Date());
    expect(await repository.findPropertyById(created.id)).toBeNull();
    expect(await repository.findPropertyBySlug(created.slug)).toBeNull();
    expect(await repository.slugExists(created.slug)).toBe(true);
    expect(
      (
        await repository.listProperties({
          q: suffix,
          status: 'PUBLISHED',
          sort: 'newest',
          page: 1,
          limit: 12,
        })
      ).total,
    ).toBe(1);
  });

  it('rejects invalid relations using real lookups', async () => {
    const missingId = randomUUID();

    await expect(
      repository.createProperty(createInput({ propertyTypeId: missingId, slug: `bad-type-${suffix}` })),
    ).rejects.toMatchObject({ code: 'INVALID_PROPERTY_TYPE' });
    await expect(
      repository.createProperty(createInput({ locationId: missingId, slug: `bad-loc-${suffix}` })),
    ).rejects.toMatchObject({ code: 'INVALID_LOCATION' });
    await expect(
      repository.createProperty(createInput({ developerId: missingId, slug: `bad-dev-${suffix}` })),
    ).rejects.toMatchObject({ code: 'INVALID_DEVELOPER' });
    await expect(
      repository.createProperty(
        createInput({ amenityIds: [missingId], slug: `bad-amenity-${suffix}` }),
      ),
    ).rejects.toMatchObject({ code: 'INVALID_AMENITY' });
    await expect(
      repository.updateProperty(missingId, { title: 'Missing property' }),
    ).rejects.toMatchObject({ code: 'PROPERTY_NOT_FOUND' });

    expect(
      await prisma.property.count({ where: { slug: { contains: `bad-` } } }),
    ).toBe(0);
  });
});
