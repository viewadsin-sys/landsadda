import type { NotificationItem } from '@landsadda/shared-types';
import { AppError } from '../../utils/app-error';
import type {
  NotificationRecord,
  NotificationService,
  NotificationServiceOptions,
} from './notifications.types';

function toItem(record: NotificationRecord): NotificationItem {
  return {
    id: record.id,
    type: record.type,
    title: record.title,
    message: record.message,
    data: record.data,
    readAt: record.readAt?.toISOString() ?? null,
    createdAt: record.createdAt.toISOString(),
  };
}

export function createNotificationService(
  options: NotificationServiceOptions,
): NotificationService {
  const { repository } = options;
  const now = options.now ?? ((): Date => new Date());

  return {
    async list(user, listOptions) {
      const result = await repository.listForUser(user.id, listOptions);

      return {
        items: result.items.map(toItem),
        total: result.total,
        page: listOptions.page,
        limit: listOptions.limit,
        unreadCount: result.unreadCount,
      };
    },

    async markRead(user, id) {
      const updated = await repository.markRead(user.id, id, now());

      if (!updated) {
        throw new AppError(404, 'NOTIFICATION_NOT_FOUND', 'Notification was not found.');
      }

      return toItem(updated);
    },

    async markAllRead(user) {
      const updated = await repository.markAllRead(user.id, now());
      return { updated };
    },
  };
}
