import { Prisma, type Developer, type PrismaClient } from '@prisma/client';
import type {
  CreateDeveloperData,
  DeveloperListFilters,
  DeveloperRecord,
  DeveloperRepository,
  DeveloperUpdateData,
} from './developers.types';

function toDeveloperRecord(developer: Developer): DeveloperRecord {
  return {
    id: developer.id,
    name: developer.name,
    slug: developer.slug,
    description: developer.description,
    logoUrl: developer.logoUrl,
    coverImageUrl: developer.coverImageUrl,
    websiteUrl: developer.websiteUrl,
    email: developer.email,
    phone: developer.phone,
    foundedYear: developer.foundedYear,
    headquarters: developer.headquarters,
    isFeatured: developer.isFeatured,
    isActive: developer.isActive,
    seoTitle: developer.seoTitle,
    seoDescription: developer.seoDescription,
    deletedAt: developer.deletedAt,
    createdAt: developer.createdAt,
    updatedAt: developer.updatedAt,
  };
}

/** Prisma-backed developer repository. Public lists show active, non-deleted rows only. */
export function createPrismaDeveloperRepository(prisma: PrismaClient): DeveloperRepository {
  return {
    async listDevelopers(filters: DeveloperListFilters) {
      const where: Prisma.DeveloperWhereInput = { deletedAt: null, isActive: true };

      if (filters.featured !== undefined) where.isFeatured = filters.featured;

      if (filters.q) {
        where.OR = [
          { name: { contains: filters.q } },
          { slug: { contains: filters.q } },
        ];
      }

      const [total, developers] = await prisma.$transaction([
        prisma.developer.count({ where }),
        prisma.developer.findMany({
          where,
          orderBy: [{ isFeatured: 'desc' }, { name: 'asc' }],
          skip: (filters.page - 1) * filters.limit,
          take: filters.limit,
        }),
      ]);

      return {
        items: developers.map(toDeveloperRecord),
        total,
        page: filters.page,
        limit: filters.limit,
      };
    },

    async findDeveloperById(id) {
      const developer = await prisma.developer.findFirst({
        where: { id, deletedAt: null },
      });

      return developer ? toDeveloperRecord(developer) : null;
    },

    async findDeveloperBySlug(slug) {
      const developer = await prisma.developer.findFirst({
        where: { slug, deletedAt: null, isActive: true },
      });

      return developer ? toDeveloperRecord(developer) : null;
    },

    async slugExists(slug) {
      const developer = await prisma.developer.findUnique({
        where: { slug },
        select: { id: true },
      });

      return developer !== null;
    },

    async createDeveloper(data: CreateDeveloperData) {
      const developer = await prisma.developer.create({ data });
      return toDeveloperRecord(developer);
    },

    async updateDeveloper(id, data: DeveloperUpdateData) {
      const update: Prisma.DeveloperUncheckedUpdateInput = {};

      if (data.name !== undefined) update.name = data.name;
      if (data.slug !== undefined) update.slug = data.slug;
      if (data.description !== undefined) update.description = data.description;
      if (data.logoUrl !== undefined) update.logoUrl = data.logoUrl;
      if (data.coverImageUrl !== undefined) update.coverImageUrl = data.coverImageUrl;
      if (data.websiteUrl !== undefined) update.websiteUrl = data.websiteUrl;
      if (data.email !== undefined) update.email = data.email;
      if (data.phone !== undefined) update.phone = data.phone;
      if (data.foundedYear !== undefined) update.foundedYear = data.foundedYear;
      if (data.headquarters !== undefined) update.headquarters = data.headquarters;
      if (data.isFeatured !== undefined) update.isFeatured = data.isFeatured;
      if (data.isActive !== undefined) update.isActive = data.isActive;
      if (data.seoTitle !== undefined) update.seoTitle = data.seoTitle;
      if (data.seoDescription !== undefined) update.seoDescription = data.seoDescription;

      const developer = await prisma.developer.update({
        where: { id },
        data: update,
      });

      return toDeveloperRecord(developer);
    },

    async softDeleteDeveloper(id, deletedAt) {
      await prisma.developer.updateMany({
        where: { id, deletedAt: null },
        data: { deletedAt, isActive: false },
      });
    },

    async countProperties(developerId) {
      return prisma.property.count({
        where: { developerId, deletedAt: null },
      });
    },

    async countPublishedProperties(developerId) {
      return prisma.property.count({
        where: { developerId, status: 'PUBLISHED', deletedAt: null },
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
