import { Prisma, type Location, type PrismaClient } from '@prisma/client';
import type {
  CreateLocationData,
  LocationListFilters,
  LocationRecord,
  LocationRepository,
  LocationUpdateData,
} from './locations.types';

function toLocationRecord(location: Location): LocationRecord {
  return {
    id: location.id,
    parentId: location.parentId,
    name: location.name,
    slug: location.slug,
    type: location.type,
    description: location.description,
    featuredImageUrl: location.featuredImageUrl,
    latitude: location.latitude === null ? null : Number(location.latitude),
    longitude: location.longitude === null ? null : Number(location.longitude),
    isFeatured: location.isFeatured,
    isActive: location.isActive,
    seoTitle: location.seoTitle,
    seoDescription: location.seoDescription,
    deletedAt: location.deletedAt,
    createdAt: location.createdAt,
    updatedAt: location.updatedAt,
  };
}

/** Prisma-backed location repository. Public lists show active, non-deleted rows only. */
export function createPrismaLocationRepository(prisma: PrismaClient): LocationRepository {
  return {
    async listLocations(filters: LocationListFilters) {
      const where: Prisma.LocationWhereInput = { deletedAt: null, isActive: true };

      if (filters.type) where.type = filters.type;
      if (filters.parentId) where.parentId = filters.parentId;
      if (filters.featured !== undefined) where.isFeatured = filters.featured;

      if (filters.q) {
        where.OR = [
          { name: { contains: filters.q } },
          { slug: { contains: filters.q } },
        ];
      }

      const [total, locations] = await prisma.$transaction([
        prisma.location.count({ where }),
        prisma.location.findMany({
          where,
          orderBy: { name: 'asc' },
          skip: (filters.page - 1) * filters.limit,
          take: filters.limit,
        }),
      ]);

      return {
        items: locations.map(toLocationRecord),
        total,
        page: filters.page,
        limit: filters.limit,
      };
    },

    async listAllNonDeleted() {
      const locations = await prisma.location.findMany({
        where: { deletedAt: null },
        orderBy: { name: 'asc' },
      });

      return locations.map(toLocationRecord);
    },

    async findLocationById(id) {
      const location = await prisma.location.findFirst({
        where: { id, deletedAt: null },
      });

      return location ? toLocationRecord(location) : null;
    },

    async findLocationBySlug(slug) {
      const location = await prisma.location.findFirst({
        where: { slug, deletedAt: null, isActive: true },
      });

      return location ? toLocationRecord(location) : null;
    },

    async slugExists(slug) {
      const location = await prisma.location.findUnique({
        where: { slug },
        select: { id: true },
      });

      return location !== null;
    },

    async createLocation(data: CreateLocationData) {
      const location = await prisma.location.create({
        data: {
          parentId: data.parentId,
          name: data.name,
          slug: data.slug,
          type: data.type,
          description: data.description,
          featuredImageUrl: data.featuredImageUrl,
          latitude: data.latitude,
          longitude: data.longitude,
          isFeatured: data.isFeatured,
          isActive: data.isActive,
          seoTitle: data.seoTitle,
          seoDescription: data.seoDescription,
        },
      });

      return toLocationRecord(location);
    },

    async updateLocation(id, data: LocationUpdateData) {
      const update: Prisma.LocationUncheckedUpdateInput = {};

      if (data.parentId !== undefined) update.parentId = data.parentId;
      if (data.name !== undefined) update.name = data.name;
      if (data.slug !== undefined) update.slug = data.slug;
      if (data.type !== undefined) update.type = data.type;
      if (data.description !== undefined) update.description = data.description;
      if (data.featuredImageUrl !== undefined) update.featuredImageUrl = data.featuredImageUrl;
      if (data.latitude !== undefined) update.latitude = data.latitude;
      if (data.longitude !== undefined) update.longitude = data.longitude;
      if (data.isFeatured !== undefined) update.isFeatured = data.isFeatured;
      if (data.isActive !== undefined) update.isActive = data.isActive;
      if (data.seoTitle !== undefined) update.seoTitle = data.seoTitle;
      if (data.seoDescription !== undefined) update.seoDescription = data.seoDescription;

      const location = await prisma.location.update({
        where: { id },
        data: update,
      });

      return toLocationRecord(location);
    },

    async softDeleteLocation(id, deletedAt) {
      await prisma.location.updateMany({
        where: { id, deletedAt: null },
        data: { deletedAt, isActive: false },
      });
    },

    async countProperties(locationIds) {
      if (locationIds.length === 0) return 0;

      return prisma.property.count({
        where: { locationId: { in: locationIds }, deletedAt: null },
      });
    },

    async countPublishedProperties(locationIds) {
      if (locationIds.length === 0) return 0;

      return prisma.property.count({
        where: {
          locationId: { in: locationIds },
          status: 'PUBLISHED',
          deletedAt: null,
        },
      });
    },

    async recordAuditLog(entry) {
      await prisma.auditLog.create({
        data: {
          userId: entry.userId,
          action: entry.action,
          entityType: entry.entityType,
          entityId: entry.entityId ?? null,
          newValues:
            entry.newValues === undefined || entry.newValues === null
              ? undefined
              : (entry.newValues as Prisma.InputJsonValue),
          ipAddress: entry.ipAddress ?? null,
          userAgent: entry.userAgent ?? null,
          requestId: entry.requestId ?? null,
        },
      });
    },
  };
}
