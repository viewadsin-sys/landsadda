import { Prisma, type PrismaClient } from '@prisma/client';
import { PROPERTY_INCLUDE, toPropertyRecord } from '../properties/properties.repository';
import type { FavoriteRecord, FavoriteRepository } from './favorites.types';

const FAVORITE_INCLUDE = {
  property: { include: PROPERTY_INCLUDE },
} satisfies Prisma.FavoriteInclude;

type FavoriteWithProperty = Prisma.FavoriteGetPayload<{ include: typeof FAVORITE_INCLUDE }>;

function toFavoriteRecord(favorite: FavoriteWithProperty): FavoriteRecord {
  return {
    userId: favorite.userId,
    propertyId: favorite.propertyId,
    createdAt: favorite.createdAt,
    property: toPropertyRecord(favorite.property),
  };
}

/** Prisma-backed favorites repository. Only published, non-deleted properties are listed. */
export function createPrismaFavoriteRepository(prisma: PrismaClient): FavoriteRepository {
  return {
    async listFavorites(userId, page, limit) {
      const where: Prisma.FavoriteWhereInput = {
        userId,
        property: { deletedAt: null, status: 'PUBLISHED' },
      };

      const [total, favorites] = await prisma.$transaction([
        prisma.favorite.count({ where }),
        prisma.favorite.findMany({
          where,
          include: FAVORITE_INCLUDE,
          orderBy: { createdAt: 'desc' },
          skip: (page - 1) * limit,
          take: limit,
        }),
      ]);

      return {
        items: favorites.map(toFavoriteRecord),
        total,
      };
    },

    async addFavorite(userId, propertyId, createdAt) {
      const existing = await prisma.favorite.findUnique({
        where: { userId_propertyId: { userId, propertyId } },
      });

      if (existing) {
        return { favoritedAt: existing.createdAt, created: false };
      }

      try {
        const favorite = await prisma.favorite.create({
          data: { userId, propertyId, createdAt },
        });
        return { favoritedAt: favorite.createdAt, created: true };
      } catch (error) {
        if ((error as { code?: string }).code === 'P2002') {
          const favorite = await prisma.favorite.findUniqueOrThrow({
            where: { userId_propertyId: { userId, propertyId } },
          });
          return { favoritedAt: favorite.createdAt, created: false };
        }

        throw error;
      }
    },

    async removeFavorite(userId, propertyId) {
      const result = await prisma.favorite.deleteMany({
        where: { userId, propertyId },
      });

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
