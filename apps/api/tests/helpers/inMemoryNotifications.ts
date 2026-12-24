import { randomUUID } from 'node:crypto';
import type { NotificationTypeValue } from '@landsadda/shared-types';
import type {
  NotificationListOptions,
  NotificationRecord,
  NotificationRepository,
} from '../../src/modules/notifications/notifications.types';
import type { NewNotificationInput } from '../../src/modules/leads/leads.types';

export interface InMemoryNotificationStore {
  records: NotificationRecord[];
  add(items: NewNotificationInput[], at?: Date): NotificationRecord[];
}

export function createInMemoryNotificationStore(now?: () => Date): InMemoryNotificationStore {
  const records: NotificationRecord[] = [];
  const clock = now ?? ((): Date => new Date());

  return {
    records,

    add(items, at) {
      const createdAt = at ?? clock();

      const created = items.map(
        (item): NotificationRecord => ({
          id: randomUUID(),
          userId: item.userId,
          type: item.type,
          title: item.title,
          message: item.message,
          data: item.data ?? null,
          readAt: null,
          createdAt,
        }),
      );

      records.push(...created);
      return created;
    },
  };
}

export interface InMemoryNotificationRepository extends NotificationRepository {
  notifications: NotificationRecord[];
}

export function createInMemoryNotificationRepository(
  store: InMemoryNotificationStore,
): InMemoryNotificationRepository {
  return {
    notifications: store.records,

    async listForUser(userId, options: NotificationListOptions) {
      const all = store.records.filter((record) => record.userId === userId);
      const filtered = options.unreadOnly
        ? all.filter((record) => record.readAt === null)
        : all;
      const sorted = filtered
        .map((record, index) => ({ record, index }))
        .sort(
          (left, right) =>
            right.record.createdAt.getTime() - left.record.createdAt.getTime() ||
            right.index - left.index,
        )
        .map((entry) => entry.record);
      const start = (options.page - 1) * options.limit;

      return {
        items: structuredClone(sorted.slice(start, start + options.limit)),
        total: sorted.length,
        unreadCount: all.filter((record) => record.readAt === null).length,
      };
    },

    async findForUser(userId, id) {
      const record = store.records.find((item) => item.id === id && item.userId === userId);
      return record ? structuredClone(record) : null;
    },

    async markRead(userId, id, at) {
      const record = store.records.find((item) => item.id === id && item.userId === userId);

      if (!record) return null;

      if (!record.readAt) {
        record.readAt = at;
      }

      return structuredClone(record);
    },

    async markAllRead(userId, at) {
      let updated = 0;

      for (const record of store.records) {
        if (record.userId === userId && record.readAt === null) {
          record.readAt = at;
          updated += 1;
        }
      }

      return updated;
    },
  };
}

/** Unused import guard so the type stays part of this helper's public shape. */
export type InMemoryNotificationType = NotificationTypeValue;
