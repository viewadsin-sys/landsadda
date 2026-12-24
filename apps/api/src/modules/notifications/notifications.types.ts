import type {
  NotificationItem,
  NotificationReadAllResult,
  NotificationTypeValue,
} from '@landsadda/shared-types';
import type { AuthenticatedUser } from '../auth/auth.types';

export interface NotificationRecord {
  id: string;
  userId: string;
  type: NotificationTypeValue;
  title: string;
  message: string;
  data: Record<string, unknown> | null;
  readAt: Date | null;
  createdAt: Date;
}

export interface NotificationListOptions {
  unreadOnly?: boolean;
  page: number;
  limit: number;
}

export interface NotificationRepository {
  listForUser(
    userId: string,
    options: NotificationListOptions,
  ): Promise<{ items: NotificationRecord[]; total: number; unreadCount: number }>;
  findForUser(userId: string, id: string): Promise<NotificationRecord | null>;
  /** Marks one notification read. Returns the record, or null when it does not belong to the user. */
  markRead(userId: string, id: string, at: Date): Promise<NotificationRecord | null>;
  markAllRead(userId: string, at: Date): Promise<number>;
}

export interface NotificationServiceOptions {
  repository: NotificationRepository;
  now?: () => Date;
}

export interface NotificationListPage {
  items: NotificationItem[];
  total: number;
  page: number;
  limit: number;
  unreadCount: number;
}

export interface NotificationService {
  list(user: AuthenticatedUser, options: NotificationListOptions): Promise<NotificationListPage>;
  markRead(user: AuthenticatedUser, id: string): Promise<NotificationItem>;
  markAllRead(user: AuthenticatedUser): Promise<NotificationReadAllResult>;
}
