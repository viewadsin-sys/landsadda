import { randomUUID } from 'node:crypto';
import type { AuditLogEntry } from '../../src/modules/auth/auth.types';
import type {
  CreateSavedSearchData,
  SavedSearchRecord,
  SavedSearchRepository,
  UpdateSavedSearchData,
} from '../../src/modules/saved-searches/saved-searches.types';

export interface InMemorySavedSearchRepository extends SavedSearchRepository {
  searches: Array<SavedSearchRecord & { seq: number }>;
  auditLogs: AuditLogEntry[];
}

export interface InMemorySavedSearchRepositoryOptions {
  now?: () => Date;
}

export function createInMemorySavedSearchRepository(
  options: InMemorySavedSearchRepositoryOptions = {},
): InMemorySavedSearchRepository {
  const searches: Array<SavedSearchRecord & { seq: number }> = [];
  const auditLogs: AuditLogEntry[] = [];
  const now = options.now ?? ((): Date => new Date());
  let sequence = 0;

  const copy = (record: SavedSearchRecord): SavedSearchRecord => structuredClone(record);

  return {
    searches,
    auditLogs,

    async listByUser(userId, page, limit) {
      const rows = searches
        .filter((item) => item.userId === userId)
        .sort(
          (left, right) =>
            right.createdAt.getTime() - left.createdAt.getTime() || right.seq - left.seq,
        );
      const start = (page - 1) * limit;

      return {
        total: rows.length,
        items: rows.slice(start, start + limit).map(copy),
      };
    },

    async countByUser(userId) {
      return searches.filter((item) => item.userId === userId).length;
    },

    async findById(userId, id) {
      const record = searches.find((item) => item.userId === userId && item.id === id);
      return record ? copy(record) : null;
    },

    async create(data: CreateSavedSearchData) {
      const timestamp = now();
      sequence += 1;
      const record: SavedSearchRecord & { seq: number } = {
        id: randomUUID(),
        userId: data.userId,
        name: data.name,
        filters: structuredClone(data.filters),
        alertEnabled: data.alertEnabled,
        lastNotifiedAt: null,
        createdAt: timestamp,
        updatedAt: timestamp,
        seq: sequence,
      };

      searches.push(record);
      return copy(record);
    },

    async update(userId, id, data: UpdateSavedSearchData) {
      const record = searches.find((item) => item.userId === userId && item.id === id);

      if (!record) {
        return null;
      }

      if (data.name !== undefined) record.name = data.name;
      if (data.filters !== undefined) record.filters = structuredClone(data.filters);
      if (data.alertEnabled !== undefined) record.alertEnabled = data.alertEnabled;
      record.updatedAt = now();

      return copy(record);
    },

    async delete(userId, id) {
      const index = searches.findIndex((item) => item.userId === userId && item.id === id);

      if (index < 0) {
        return false;
      }

      searches.splice(index, 1);
      return true;
    },

    async recordAuditLog(entry) {
      auditLogs.push(structuredClone(entry));
    },
  };
}
