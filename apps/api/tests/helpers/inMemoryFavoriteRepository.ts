import type { AuditLogEntry } from '../../src/modules/auth/auth.types';
import type { FavoriteRecord, FavoriteRepository } from '../../src/modules/favorites/favorites.types';
import type { InMemoryPropertyRepository } from './inMemoryPropertyRepository';

interface StoredFavorite {
  userId: string;
  propertyId: string;
  createdAt: Date;
  seq: number;
}

export interface InMemoryFavoriteRepository extends FavoriteRepository {
  favorites: StoredFavorite[];
  auditLogs: AuditLogEntry[];
}

export function createInMemoryFavoriteRepository(
  propertyRepository: InMemoryPropertyRepository,
): InMemoryFavoriteRepository {
  const favorites: StoredFavorite[] = [];
  const auditLogs: AuditLogEntry[] = [];
  let sequence = 0;

  return {
    favorites,
    auditLogs,

    async listFavorites(userId, page, limit) {
      const rows = favorites
        .filter((favorite) => favorite.userId === userId)
        .map((favorite) => {
          const property = propertyRepository.properties.find(
            (item) =>
              item.id === favorite.propertyId &&
              item.deletedAt === null &&
              item.status === 'PUBLISHED',
          );
          return property ? { favorite, property } : null;
        })
        .filter((row): row is { favorite: StoredFavorite; property: NonNullable<typeof row>['property'] } => row !== null)
        .sort(
          (left, right) =>
            right.favorite.createdAt.getTime() - left.favorite.createdAt.getTime() ||
            right.favorite.seq - left.favorite.seq,
        );

      const start = (page - 1) * limit;

      return {
        total: rows.length,
        items: rows.slice(start, start + limit).map(
          (row): FavoriteRecord => ({
            userId: row.favorite.userId,
            propertyId: row.favorite.propertyId,
            createdAt: row.favorite.createdAt,
            property: structuredClone(row.property),
          }),
        ),
      };
    },

    async addFavorite(userId, propertyId, createdAt) {
      const existing = favorites.find(
        (favorite) => favorite.userId === userId && favorite.propertyId === propertyId,
      );

      if (existing) {
        return { favoritedAt: existing.createdAt, created: false };
      }

      sequence += 1;
      favorites.push({ userId, propertyId, createdAt, seq: sequence });
      return { favoritedAt: createdAt, created: true };
    },

    async removeFavorite(userId, propertyId) {
      const index = favorites.findIndex(
        (favorite) => favorite.userId === userId && favorite.propertyId === propertyId,
      );

      if (index < 0) {
        return false;
      }

      favorites.splice(index, 1);
      return true;
    },

    async recordAuditLog(entry) {
      auditLogs.push(structuredClone(entry));
    },
  };
}
