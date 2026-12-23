import { Prisma, type PrismaClient } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import { createPrismaFavoriteRepository } from '../src/modules/favorites/favorites.repository';
import { createPrismaMediaRepository } from '../src/modules/media/media.repository';
import { createPrismaSavedSearchRepository } from '../src/modules/saved-searches/saved-searches.repository';
import { AppError } from '../src/utils/app-error';

const USER_ID = '11111111-1111-4111-8111-111111111111';
const PROPERTY_ID = '22222222-2222-4222-8222-222222222222';
const IMAGE_ID = '33333333-3333-4333-8333-333333333331';
const SECOND_IMAGE_ID = '33333333-3333-4333-8333-333333333332';
const DOCUMENT_ID = '44444444-4444-4444-8444-444444444441';
const SAVED_SEARCH_ID = '55555555-5555-4555-8555-555555555551';
const NOW = new Date('2026-06-01T10:00:00.000Z');

function propertyRow() {
  return {
    id: PROPERTY_ID,
    title: 'Gated Villa Plot in Shadnagar',
    slug: 'gated-villa-plot-in-shadnagar',
    description:
      'A 300 square yard DTCP approved villa plot in a gated layout with blacktop roads and clear title.',
    propertyTypeId: '66666666-6666-4666-8666-666666666661',
    category: 'OPEN_PLOTS',
    listingType: 'SALE',
    price: new Prisma.Decimal('4500000.50'),
    pricePerSqYard: new Prisma.Decimal('15000.00'),
    area: new Prisma.Decimal('300.00'),
    areaUnit: 'SQ_YARD',
    locationId: '77777777-7777-4777-8777-777777777771',
    address: 'Survey 45, Kadthal Road, Shadnagar, Telangana',
    latitude: null,
    longitude: null,
    facing: 'EAST',
    approvalType: 'DTCP',
    reraNumber: null,
    developerId: null,
    videoUrl: null,
    isFeatured: true,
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
    propertyType: { id: '66666666-6666-4666-8666-666666666661', name: 'Open Plots', slug: 'open-plots' },
    location: { id: '77777777-7777-4777-8777-777777777771', name: 'Shadnagar', slug: 'shadnagar' },
    developer: null,
    createdBy: { id: USER_ID, name: 'Platform Admin' },
    assignedAgent: null,
    images: [
      {
        id: IMAGE_ID,
        url: 'https://res.cloudinary.com/test-cloud/image/upload/v1/plot.jpg',
        cloudinaryPublicId: 'landsadda/properties/plot',
        altText: null,
        caption: null,
        width: 1200,
        height: 800,
        isPrimary: true,
        sortOrder: 0,
      },
    ],
    specifications: [],
    amenities: [],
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

function imageRow(overrides: Record<string, unknown> = {}) {
  return {
    id: IMAGE_ID,
    propertyId: PROPERTY_ID,
    url: 'https://res.cloudinary.com/test-cloud/image/upload/v1/plot.jpg',
    cloudinaryPublicId: 'landsadda/properties/images/img-1',
    altText: 'East view',
    caption: null,
    width: 1200,
    height: 800,
    isPrimary: true,
    sortOrder: 0,
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  };
}

function documentRow(overrides: Record<string, unknown> = {}) {
  return {
    id: DOCUMENT_ID,
    propertyId: PROPERTY_ID,
    title: 'DTCP Approval Certificate',
    fileUrl: 'https://res.cloudinary.com/test-cloud/raw/authenticated/v1/doc.pdf',
    cloudinaryPublicId: 'landsadda/properties/documents/doc.pdf',
    type: 'LEGAL_DOCUMENT',
    isPublic: false,
    sortOrder: 0,
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  };
}

function savedSearchRow(overrides: Record<string, unknown> = {}) {
  return {
    id: SAVED_SEARCH_ID,
    userId: USER_ID,
    name: 'Shadnagar plots under 50 lakh',
    filters: { category: 'OPEN_PLOTS', maxPrice: 5000000, sort: 'price_asc' },
    alertEnabled: true,
    lastNotifiedAt: null,
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  };
}

describe('Prisma favorites repository', () => {
  function build() {
    const favorite = {
      count: vi.fn().mockResolvedValue(1),
      findMany: vi.fn().mockResolvedValue([
        { userId: USER_ID, propertyId: PROPERTY_ID, createdAt: NOW, property: propertyRow() },
      ]),
      findUnique: vi.fn(),
      findUniqueOrThrow: vi.fn(),
      create: vi.fn(),
      deleteMany: vi.fn(),
    };
    const auditLog = { create: vi.fn().mockResolvedValue({}) };
    const prisma = { favorite, auditLog } as unknown as PrismaClient;
    (prisma as unknown as { $transaction: unknown }).$transaction = transactionMock({
      favorite,
      auditLog,
    });
    return { prisma, favorite, auditLog };
  }

  it('lists only published non-deleted favorites with pagination and mapped property records', async () => {
    const { prisma, favorite } = build();
    const repository = createPrismaFavoriteRepository(prisma);

    const result = await repository.listFavorites(USER_ID, 2, 10);

    const where = { userId: USER_ID, property: { deletedAt: null, status: 'PUBLISHED' } };
    expect(favorite.count).toHaveBeenCalledWith({ where });
    expect(favorite.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where, skip: 10, take: 10, orderBy: { createdAt: 'desc' } }),
    );
    expect(result.total).toBe(1);
    expect(result.items[0]).toMatchObject({
      userId: USER_ID,
      propertyId: PROPERTY_ID,
      createdAt: NOW,
      property: { id: PROPERTY_ID, price: 4500000.5, status: 'PUBLISHED' },
    });
    expect(result.items[0]?.property.images[0]).toMatchObject({
      id: IMAGE_ID,
      isPrimary: true,
    });
  });

  it('adds favorites once, handles races and removes them', async () => {
    const { prisma, favorite } = build();
    const repository = createPrismaFavoriteRepository(prisma);

    favorite.findUnique.mockResolvedValueOnce({
      userId: USER_ID,
      propertyId: PROPERTY_ID,
      createdAt: new Date('2026-05-01T00:00:00.000Z'),
    });
    expect(await repository.addFavorite(USER_ID, PROPERTY_ID, NOW)).toEqual({
      favoritedAt: new Date('2026-05-01T00:00:00.000Z'),
      created: false,
    });
    expect(favorite.create).not.toHaveBeenCalled();

    favorite.findUnique.mockResolvedValueOnce(null);
    favorite.create.mockResolvedValueOnce({ userId: USER_ID, propertyId: PROPERTY_ID, createdAt: NOW });
    expect(await repository.addFavorite(USER_ID, PROPERTY_ID, NOW)).toEqual({
      favoritedAt: NOW,
      created: true,
    });
    expect(favorite.create).toHaveBeenCalledWith({
      data: { userId: USER_ID, propertyId: PROPERTY_ID, createdAt: NOW },
    });

    favorite.findUnique.mockResolvedValueOnce(null);
    favorite.create.mockRejectedValueOnce({ code: 'P2002' });
    favorite.findUniqueOrThrow.mockResolvedValueOnce({
      userId: USER_ID,
      propertyId: PROPERTY_ID,
      createdAt: new Date('2026-05-02T00:00:00.000Z'),
    });
    expect(await repository.addFavorite(USER_ID, PROPERTY_ID, NOW)).toEqual({
      favoritedAt: new Date('2026-05-02T00:00:00.000Z'),
      created: false,
    });

    favorite.deleteMany.mockResolvedValueOnce({ count: 1 });
    expect(await repository.removeFavorite(USER_ID, PROPERTY_ID)).toBe(true);
    expect(favorite.deleteMany).toHaveBeenCalledWith({
      where: { userId: USER_ID, propertyId: PROPERTY_ID },
    });

    favorite.deleteMany.mockResolvedValueOnce({ count: 0 });
    expect(await repository.removeFavorite(USER_ID, PROPERTY_ID)).toBe(false);
  });

  it('writes favorite audit logs', async () => {
    const { prisma, auditLog } = build();
    const repository = createPrismaFavoriteRepository(prisma);

    await repository.recordAuditLog({
      userId: USER_ID,
      action: 'favorite.added',
      entityType: 'favorite',
      entityId: PROPERTY_ID,
      newValues: { propertyId: PROPERTY_ID },
    });

    expect(auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: USER_ID,
        action: 'favorite.added',
        entityType: 'favorite',
        entityId: PROPERTY_ID,
        newValues: { propertyId: PROPERTY_ID },
      }),
    });
  });
});

describe('Prisma saved searches repository', () => {
  function build() {
    const savedSearch = {
      count: vi.fn().mockResolvedValue(1),
      findMany: vi.fn().mockResolvedValue([savedSearchRow()]),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      deleteMany: vi.fn(),
    };
    const auditLog = { create: vi.fn().mockResolvedValue({}) };
    const prisma = { savedSearch, auditLog } as unknown as PrismaClient;
    (prisma as unknown as { $transaction: unknown }).$transaction = transactionMock({
      savedSearch,
      auditLog,
    });
    return { prisma, savedSearch, auditLog };
  }

  it('stores filters as JSON and maps rows back to saved search records', async () => {
    const { prisma, savedSearch } = build();
    const repository = createPrismaSavedSearchRepository(prisma);
    const filters = { category: 'OPEN_PLOTS' as const, maxPrice: 5000000, sort: 'price_asc' as const };
    savedSearch.create.mockResolvedValueOnce(savedSearchRow({ filters }));

    const created = await repository.create({
      userId: USER_ID,
      name: 'Shadnagar plots under 50 lakh',
      filters,
      alertEnabled: true,
    });

    expect(savedSearch.create).toHaveBeenCalledWith({
      data: {
        userId: USER_ID,
        name: 'Shadnagar plots under 50 lakh',
        filters,
        alertEnabled: true,
      },
    });
    expect(created).toMatchObject({
      id: SAVED_SEARCH_ID,
      userId: USER_ID,
      name: 'Shadnagar plots under 50 lakh',
      filters,
      alertEnabled: true,
      lastNotifiedAt: null,
      createdAt: NOW,
    });
  });

  it('lists saved searches by user with pagination', async () => {
    const { prisma, savedSearch } = build();
    const repository = createPrismaSavedSearchRepository(prisma);

    const result = await repository.listByUser(USER_ID, 3, 5);

    expect(savedSearch.count).toHaveBeenCalledWith({ where: { userId: USER_ID } });
    expect(savedSearch.findMany).toHaveBeenCalledWith({
      where: { userId: USER_ID },
      orderBy: { createdAt: 'desc' },
      skip: 10,
      take: 5,
    });
    expect(result.total).toBe(1);
    expect(result.items[0]?.id).toBe(SAVED_SEARCH_ID);
  });

  it('scopes find, update and delete to the owner', async () => {
    const { prisma, savedSearch } = build();
    const repository = createPrismaSavedSearchRepository(prisma);

    savedSearch.findFirst.mockResolvedValueOnce(null);
    expect(await repository.findById(USER_ID, SAVED_SEARCH_ID)).toBeNull();
    expect(savedSearch.findFirst).toHaveBeenCalledWith({
      where: { id: SAVED_SEARCH_ID, userId: USER_ID },
    });

    savedSearch.findFirst.mockResolvedValueOnce(null);
    expect(await repository.update(USER_ID, SAVED_SEARCH_ID, { name: 'Renamed' })).toBeNull();
    expect(savedSearch.update).not.toHaveBeenCalled();

    savedSearch.findFirst.mockResolvedValueOnce(savedSearchRow());
    savedSearch.update.mockResolvedValueOnce(
      savedSearchRow({ name: 'Renamed', alertEnabled: false }),
    );
    const updated = await repository.update(USER_ID, SAVED_SEARCH_ID, {
      name: 'Renamed',
      filters: { category: 'APARTMENTS' },
      alertEnabled: false,
    });
    expect(savedSearch.update).toHaveBeenCalledWith({
      where: { id: SAVED_SEARCH_ID },
      data: {
        name: 'Renamed',
        filters: { category: 'APARTMENTS' },
        alertEnabled: false,
      },
    });
    expect(updated).toMatchObject({ name: 'Renamed', alertEnabled: false });

    savedSearch.deleteMany.mockResolvedValueOnce({ count: 1 });
    expect(await repository.delete(USER_ID, SAVED_SEARCH_ID)).toBe(true);
    expect(savedSearch.deleteMany).toHaveBeenCalledWith({
      where: { id: SAVED_SEARCH_ID, userId: USER_ID },
    });

    savedSearch.deleteMany.mockResolvedValueOnce({ count: 0 });
    expect(await repository.delete(USER_ID, SAVED_SEARCH_ID)).toBe(false);
  });
});

describe('Prisma media repository', () => {
  function build() {
    const propertyImage = {
      count: vi.fn(),
      updateMany: vi.fn().mockResolvedValue({ count: 0 }),
      findFirst: vi.fn(),
      create: vi.fn(),
      delete: vi.fn().mockResolvedValue({}),
      update: vi.fn().mockResolvedValue({}),
    };
    const propertyDocument = {
      findFirst: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      deleteMany: vi.fn(),
    };
    const auditLog = { create: vi.fn().mockResolvedValue({}) };
    const prisma = { propertyImage, propertyDocument, auditLog } as unknown as PrismaClient;
    (prisma as unknown as { $transaction: unknown }).$transaction = transactionMock({
      propertyImage,
      propertyDocument,
      auditLog,
    });
    return { prisma, propertyImage, propertyDocument, auditLog };
  }

  function imageInput(overrides: Record<string, unknown> = {}) {
    return {
      propertyId: PROPERTY_ID,
      url: 'https://res.cloudinary.com/test-cloud/image/upload/v1/plot.jpg',
      cloudinaryPublicId: 'landsadda/properties/images/img-1',
      altText: 'East view',
      caption: null,
      width: 1200,
      height: 800,
      isPrimary: false,
      ...overrides,
    };
  }

  it('makes the first image primary, clears older primaries and appends sort order', async () => {
    const { prisma, propertyImage } = build();
    const repository = createPrismaMediaRepository(prisma);

    propertyImage.count.mockResolvedValueOnce(0);
    propertyImage.findFirst.mockResolvedValueOnce(null);
    propertyImage.create.mockResolvedValueOnce(imageRow());

    const first = await repository.createImage(imageInput());

    expect(propertyImage.updateMany).not.toHaveBeenCalled();
    expect(propertyImage.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ isPrimary: true, sortOrder: 0, propertyId: PROPERTY_ID }),
    });
    expect(first).toMatchObject({ id: IMAGE_ID, isPrimary: true, sortOrder: 0, width: 1200 });

    propertyImage.count.mockResolvedValueOnce(2);
    propertyImage.findFirst.mockResolvedValueOnce({ sortOrder: 4 });
    propertyImage.create.mockResolvedValueOnce(
      imageRow({ id: SECOND_IMAGE_ID, isPrimary: true, sortOrder: 5 }),
    );

    const second = await repository.createImage(imageInput({ isPrimary: true, sortOrder: undefined }));

    expect(propertyImage.updateMany).toHaveBeenCalledWith({
      where: { propertyId: PROPERTY_ID, isPrimary: true },
      data: { isPrimary: false },
    });
    expect(propertyImage.create).toHaveBeenLastCalledWith({
      data: expect.objectContaining({ isPrimary: true, sortOrder: 5 }),
    });
    expect(second).toMatchObject({ id: SECOND_IMAGE_ID, isPrimary: true, sortOrder: 5 });
  });

  it('deletes images and promotes the next image when the primary is removed', async () => {
    const { prisma, propertyImage } = build();
    const repository = createPrismaMediaRepository(prisma);

    propertyImage.findFirst
      .mockResolvedValueOnce(imageRow({ isPrimary: true }))
      .mockResolvedValueOnce(imageRow({ id: SECOND_IMAGE_ID, isPrimary: false, sortOrder: 1 }));

    await repository.deleteImage(PROPERTY_ID, IMAGE_ID);

    expect(propertyImage.delete).toHaveBeenCalledWith({ where: { id: IMAGE_ID } });
    expect(propertyImage.update).toHaveBeenCalledWith({
      where: { id: SECOND_IMAGE_ID },
      data: { isPrimary: true },
    });

    propertyImage.update.mockClear();
    propertyImage.findFirst.mockResolvedValueOnce(imageRow({ isPrimary: false }));
    await repository.deleteImage(PROPERTY_ID, IMAGE_ID);
    expect(propertyImage.update).not.toHaveBeenCalled();

    propertyImage.findFirst.mockResolvedValueOnce(null);
    await expect(repository.deleteImage(PROPERTY_ID, IMAGE_ID)).rejects.toMatchObject({
      code: 'IMAGE_NOT_FOUND',
    });
  });

  it('creates, lists and deletes documents', async () => {
    const { prisma, propertyDocument, auditLog } = build();
    const repository = createPrismaMediaRepository(prisma);

    propertyDocument.findFirst.mockResolvedValueOnce({ sortOrder: 2 });
    propertyDocument.create.mockResolvedValueOnce(documentRow({ sortOrder: 3 }));

    const created = await repository.createDocument({
      propertyId: PROPERTY_ID,
      title: 'DTCP Approval Certificate',
      fileUrl: 'https://res.cloudinary.com/test-cloud/raw/authenticated/v1/doc.pdf',
      cloudinaryPublicId: 'landsadda/properties/documents/doc.pdf',
      type: 'LEGAL_DOCUMENT',
      isPublic: false,
    });

    expect(propertyDocument.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        propertyId: PROPERTY_ID,
        type: 'LEGAL_DOCUMENT',
        isPublic: false,
        sortOrder: 3,
      }),
    });
    expect(created).toMatchObject({
      id: DOCUMENT_ID,
      type: 'LEGAL_DOCUMENT',
      isPublic: false,
      sortOrder: 3,
      createdAt: NOW,
    });

    propertyDocument.findMany.mockResolvedValueOnce([
      documentRow(),
      documentRow({ id: 'doc-2', sortOrder: 1, isPublic: true, type: 'BROCHURE' }),
    ]);
    const documents = await repository.listDocuments(PROPERTY_ID);
    expect(propertyDocument.findMany).toHaveBeenCalledWith({
      where: { propertyId: PROPERTY_ID },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    expect(documents).toHaveLength(2);
    expect(documents[1]).toMatchObject({ isPublic: true, type: 'BROCHURE' });

    propertyDocument.findFirst.mockResolvedValueOnce(documentRow());
    expect(await repository.findDocumentById(PROPERTY_ID, DOCUMENT_ID)).toMatchObject({
      id: DOCUMENT_ID,
    });

    propertyDocument.deleteMany.mockResolvedValueOnce({ count: 0 });
    await expect(repository.deleteDocument(PROPERTY_ID, DOCUMENT_ID)).rejects.toBeInstanceOf(AppError);

    propertyDocument.deleteMany.mockResolvedValueOnce({ count: 1 });
    await expect(repository.deleteDocument(PROPERTY_ID, DOCUMENT_ID)).resolves.toBeUndefined();

    await repository.recordAuditLog({
      userId: USER_ID,
      action: 'property.image_uploaded',
      entityType: 'property',
      entityId: PROPERTY_ID,
      newValues: { imageId: IMAGE_ID },
    });
    expect(auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ action: 'property.image_uploaded', entityId: PROPERTY_ID }),
    });
  });
});
