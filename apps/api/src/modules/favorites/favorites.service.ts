import { logger } from '../../config/logger';
import { AppError } from '../../utils/app-error';
import type { AuditLogEntry, AuthenticatedUser } from '../auth/auth.types';
import { toPropertySummary } from '../properties/properties.service';
import type { FavoriteService, FavoriteServiceOptions } from './favorites.types';

export function createFavoriteService(options: FavoriteServiceOptions): FavoriteService {
  const { repository, propertyRepository } = options;
  const now = options.now ?? ((): Date => new Date());

  const recordAudit = async (entry: AuditLogEntry): Promise<void> => {
    try {
      await repository.recordAuditLog(entry);
    } catch (error) {
      logger.warn({ err: error }, 'Failed to write favorite audit log entry');
    }
  };

  const audit = (
    user: AuthenticatedUser,
    action: string,
    propertyId: string,
    newValues?: Record<string, unknown>,
  ): Promise<void> =>
    recordAudit({
      userId: user.id,
      action,
      entityType: 'favorite',
      entityId: propertyId,
      newValues: newValues ?? null,
    });

  return {
    async list(user, page, limit) {
      const result = await repository.listFavorites(user.id, page, limit);

      return {
        items: result.items.map((item) => ({
          favoritedAt: item.createdAt.toISOString(),
          property: toPropertySummary(item.property),
        })),
        total: result.total,
        page,
        limit,
      };
    },

    async add(user, propertyId) {
      const property = await propertyRepository.findPropertyById(propertyId);

      if (!property || property.status !== 'PUBLISHED') {
        throw new AppError(404, 'PROPERTY_NOT_FOUND', 'Property was not found.');
      }

      const result = await repository.addFavorite(user.id, property.id, now());

      if (result.created) {
        await audit(user, 'favorite.added', property.id, { propertyId: property.id });
      }

      return {
        favorited: true,
        favoritedAt: result.favoritedAt.toISOString(),
        created: result.created,
      };
    },

    async remove(user, propertyId) {
      const removed = await repository.removeFavorite(user.id, propertyId);

      if (removed) {
        await audit(user, 'favorite.removed', propertyId, { propertyId });
      }

      return { removed };
    },
  };
}
