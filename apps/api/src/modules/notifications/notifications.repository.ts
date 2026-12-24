import type { Prisma, PrismaClient } from '@prisma/client';
import type { NotificationRecord, NotificationRepository } from './notifications.types';

type NotificationRow = {
  id: string;
  userId: string;
  type: NotificationRecord['type'];
  title: string;
  message: string;
  data: unknown;
  readAt: Date | null;
  createdAt: Date;
};

function toNotificationRecord(row: NotificationRow): NotificationRecord {
  return {
    id: row.id,
    userId: row.userId,
    type: row.type,
    title: row.title,
    message: row.message,
    data:
      row.data !== null && typeof row.data === 'object' && !Array.isArray(row.data)
        ? (row.data as Record<string, unknown>)
        : null,
    readAt: row.readAt,
    createdAt: row.createdAt,
  };
}

/** Prisma-backed notification inbox repository. */
export function createPrismaNotificationRepository(prisma: PrismaClient): NotificationRepository {
  return {
    async listForUser(userId, options) {
      const where: Prisma.NotificationWhereInput = {
        userId,
        ...(options.unreadOnly ? { readAt: null } : {}),
      };

      const [total, unreadCount, rows] = await prisma.$transaction([
        prisma.notification.count({ where }),
        prisma.notification.count({ where: { userId, readAt: null } }),
        prisma.notification.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          skip: (options.page - 1) * options.limit,
          take: options.limit,
        }),
      ]);

      return { items: rows.map(toNotificationRecord), total, unreadCount };
    },

    async findForUser(userId, id) {
      const row = await prisma.notification.findFirst({ where: { id, userId } });
      return row ? toNotificationRecord(row) : null;
    },

    async markRead(userId, id, at) {
      const existing = await prisma.notification.findFirst({ where: { id, userId } });

      if (!existing) {
        return null;
      }

      if (existing.readAt) {
        return toNotificationRecord(existing);
      }

      const updated = await prisma.notification.update({
        where: { id },
        data: { readAt: at },
      });

      return toNotificationRecord(updated);
    },

    async markAllRead(userId, at) {
      const result = await prisma.notification.updateMany({
        where: { userId, readAt: null },
        data: { readAt: at },
      });

      return result.count;
    },
  };
}
