import { logger } from '../../config/logger';
import { AppError } from '../../utils/app-error';
import type { AuditLogEntry, AuthenticatedUser } from '../auth/auth.types';
import type {
  SavedSearchRecord,
  SavedSearchService,
  SavedSearchServiceOptions,
} from './saved-searches.types';

const MAX_SAVED_SEARCHES_PER_USER = 50;

function toSummary(record: SavedSearchRecord) {
  return {
    id: record.id,
    name: record.name,
    filters: record.filters,
    alertEnabled: record.alertEnabled,
    lastNotifiedAt: record.lastNotifiedAt?.toISOString() ?? null,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

export function createSavedSearchService(options: SavedSearchServiceOptions): SavedSearchService {
  const { repository, propertyService } = options;

  const recordAudit = async (entry: AuditLogEntry): Promise<void> => {
    try {
      await repository.recordAuditLog(entry);
    } catch (error) {
      logger.warn({ err: error }, 'Failed to write saved search audit log entry');
    }
  };

  const audit = (
    user: AuthenticatedUser,
    action: string,
    savedSearchId: string,
    newValues?: Record<string, unknown>,
  ): Promise<void> =>
    recordAudit({
      userId: user.id,
      action,
      entityType: 'saved_search',
      entityId: savedSearchId,
      newValues: newValues ?? null,
    });

  const requireSavedSearch = async (
    user: AuthenticatedUser,
    id: string,
  ): Promise<SavedSearchRecord> => {
    const record = await repository.findById(user.id, id);

    if (!record) {
      throw new AppError(404, 'SAVED_SEARCH_NOT_FOUND', 'Saved search was not found.');
    }

    return record;
  };

  return {
    async list(user, page, limit) {
      const result = await repository.listByUser(user.id, page, limit);

      return {
        items: result.items.map(toSummary),
        total: result.total,
        page,
        limit,
      };
    },

    async get(user, id) {
      return toSummary(await requireSavedSearch(user, id));
    },

    async create(user, input) {
      const count = await repository.countByUser(user.id);

      if (count >= MAX_SAVED_SEARCHES_PER_USER) {
        throw new AppError(
          409,
          'SAVED_SEARCH_LIMIT_REACHED',
          `You can keep up to ${MAX_SAVED_SEARCHES_PER_USER} saved searches. Delete one before adding another.`,
        );
      }

      const record = await repository.create({
        userId: user.id,
        name: input.name,
        filters: input.filters,
        alertEnabled: input.alertEnabled,
      });

      await audit(user, 'saved_search.created', record.id, {
        name: record.name,
        alertEnabled: record.alertEnabled,
      });

      return toSummary(record);
    },

    async update(user, id, input) {
      const existing = await requireSavedSearch(user, id);
      const data: { name?: string; filters?: SavedSearchRecord['filters']; alertEnabled?: boolean } =
        {};

      if (input.name !== undefined) data.name = input.name;
      if (input.filters !== undefined) data.filters = input.filters;
      if (input.alertEnabled !== undefined) data.alertEnabled = input.alertEnabled;

      const updated = await repository.update(user.id, existing.id, data);

      if (!updated) {
        throw new AppError(404, 'SAVED_SEARCH_NOT_FOUND', 'Saved search was not found.');
      }

      await audit(user, 'saved_search.updated', updated.id, { fields: Object.keys(data) });
      return toSummary(updated);
    },

    async remove(user, id) {
      const deleted = await repository.delete(user.id, id);

      if (!deleted) {
        throw new AppError(404, 'SAVED_SEARCH_NOT_FOUND', 'Saved search was not found.');
      }

      await audit(user, 'saved_search.deleted', id, { savedSearchId: id });
      return { deleted: true };
    },

    async run(user, id, page, limit) {
      const record = await requireSavedSearch(user, id);
      const filters = record.filters;

      return propertyService.listPublic({
        q: filters.q,
        category: filters.category,
        listingType: filters.listingType,
        propertyTypeId: filters.propertyTypeId,
        type: filters.type,
        locationId: filters.locationId,
        location: filters.location,
        developer: filters.developer,
        amenities: filters.amenities,
        minPrice: filters.minPrice,
        maxPrice: filters.maxPrice,
        minArea: filters.minArea,
        maxArea: filters.maxArea,
        facing: filters.facing,
        approvalType: filters.approvalType,
        featured: filters.featured,
        sort: filters.sort ?? 'newest',
        page,
        limit,
      });
    },
  };
}
