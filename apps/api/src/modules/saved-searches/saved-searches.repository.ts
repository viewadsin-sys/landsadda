import { Prisma, type PrismaClient, type SavedSearch } from '@prisma/client';
import type { SavedSearchFilters } from '@landsadda/shared-types';
import type {
  CreateSavedSearchData,
  SavedSearchRecord,
  SavedSearchRepository,
  UpdateSavedSearchData,
} from './saved-searches.types';

function toSavedSearchRecord(row: SavedSearch): SavedSearchRecord {
  return {
    id: row.id,
    userId: row.userId,
    name: row.name,
    filters: row.filters as unknown as SavedSearchFilters,
    alertEnabled: row.alertEnabled,
    lastNotifiedAt: row.lastNotifiedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function createPrismaSavedSearchRepository(prisma: PrismaClient): SavedSearchRepository {
  return {
    async listByUser(userId, page, limit) {
      const where: Prisma.SavedSearchWhereInput = { userId };

      const [total, rows] = await prisma.$transaction([
        prisma.savedSearch.count({ where }),
        prisma.savedSearch.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          skip: (page - 1) * limit,
          take: limit,
        }),
      ]);

      return { items: rows.map(toSavedSearchRecord), total };
    },

    async countByUser(userId) {
      return prisma.savedSearch.count({ where: { userId } });
    },

    async findById(userId, id) {
      const row = await prisma.savedSearch.findFirst({ where: { id, userId } });
      return row ? toSavedSearchRecord(row) : null;
    },

    async create(data: CreateSavedSearchData) {
      const row = await prisma.savedSearch.create({
        data: {
          userId: data.userId,
          name: data.name,
          filters: data.filters as unknown as Prisma.InputJsonValue,
          alertEnabled: data.alertEnabled,
        },
      });

      return toSavedSearchRecord(row);
    },

    async update(userId, id, data: UpdateSavedSearchData) {
      return prisma.$transaction(async (tx) => {
        const existing = await tx.savedSearch.findFirst({ where: { id, userId } });

        if (!existing) {
          return null;
        }

        const update: Prisma.SavedSearchUpdateInput = {};

        if (data.name !== undefined) update.name = data.name;
        if (data.filters !== undefined) {
          update.filters = data.filters as unknown as Prisma.InputJsonValue;
        }
        if (data.alertEnabled !== undefined) update.alertEnabled = data.alertEnabled;

        const row = await tx.savedSearch.update({ where: { id: existing.id }, data: update });
        return toSavedSearchRecord(row);
      });
    },

    async delete(userId, id) {
      const result = await prisma.savedSearch.deleteMany({ where: { id, userId } });
      return result.count > 0;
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
