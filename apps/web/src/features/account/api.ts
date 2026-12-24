import type {
  AuthUser,
  EnquirySummary,
  FavoriteAddResult,
  FavoriteItem,
  FavoriteRemoveResult,
  NotificationItem,
  NotificationReadAllResult,
  PaginationMeta,
  PropertyViewResult,
  RecentlyViewedItem,
} from '@landsadda/shared-types';
import type { UpdateProfileInput } from '@landsadda/validation';
import { queryOptions } from '@tanstack/react-query';
import { apiList, apiRequest } from '../../lib/api-client';

/* --------------------------------- Favorites -------------------------------- */

export async function listFavorites(page = 1, limit = 12) {
  const search = new URLSearchParams({ page: String(page), limit: String(limit) });
  return apiList<FavoriteItem>(`/users/me/favorites?${search.toString()}`);
}

export const favoritesQuery = (page = 1, limit = 12) =>
  queryOptions({
    queryKey: ['account', 'favorites', page, limit],
    queryFn: () => listFavorites(page, limit),
    staleTime: 15_000,
  });

export async function addFavorite(propertyId: string): Promise<FavoriteAddResult> {
  return apiRequest<FavoriteAddResult>('/users/me/favorites', {
    method: 'POST',
    body: JSON.stringify({ propertyId }),
  });
}

export async function removeFavorite(propertyId: string): Promise<FavoriteRemoveResult> {
  return apiRequest<FavoriteRemoveResult>(`/users/me/favorites/${encodeURIComponent(propertyId)}`, {
    method: 'DELETE',
  });
}

/* --------------------------------- Enquiries -------------------------------- */

export async function listMyEnquiries(page = 1, limit = 10) {
  const search = new URLSearchParams({ page: String(page), limit: String(limit) });
  return apiList<EnquirySummary>(`/users/me/enquiries?${search.toString()}`);
}

export const myEnquiriesQuery = (page = 1, limit = 10) =>
  queryOptions({
    queryKey: ['account', 'enquiries', page, limit],
    queryFn: () => listMyEnquiries(page, limit),
    staleTime: 15_000,
  });

/* ------------------------------ Recently viewed ----------------------------- */

export async function listRecentlyViewed(limit = 8): Promise<RecentlyViewedItem[]> {
  return apiRequest<RecentlyViewedItem[]>(`/users/me/recently-viewed?limit=${limit}`);
}

export const recentlyViewedQuery = (limit = 8) =>
  queryOptions({
    queryKey: ['account', 'recently-viewed', limit],
    queryFn: () => listRecentlyViewed(limit),
    staleTime: 15_000,
  });

/* ------------------------------- Notifications ------------------------------ */

export interface NotificationListResult {
  items: NotificationItem[];
  pagination: PaginationMeta | null;
}

export async function listNotifications(page = 1, limit = 20): Promise<NotificationListResult> {
  const search = new URLSearchParams({ page: String(page), limit: String(limit) });
  return apiList<NotificationItem>(`/users/me/notifications?${search.toString()}`);
}

export const notificationsQuery = (page = 1, limit = 20) =>
  queryOptions({
    queryKey: ['account', 'notifications', page, limit],
    queryFn: () => listNotifications(page, limit),
    staleTime: 15_000,
  });

export async function markNotificationRead(id: string): Promise<NotificationItem> {
  return apiRequest<NotificationItem>(`/users/me/notifications/${encodeURIComponent(id)}/read`, {
    method: 'PATCH',
  });
}

export async function markAllNotificationsRead(): Promise<NotificationReadAllResult> {
  return apiRequest<NotificationReadAllResult>('/users/me/notifications/read-all', {
    method: 'POST',
  });
}

/* ---------------------------------- Profile --------------------------------- */

export async function updateProfile(input: UpdateProfileInput): Promise<AuthUser> {
  return apiRequest<AuthUser>('/users/me', {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

/* ----------------------------------- Views ---------------------------------- */

export async function recordPropertyView(propertyId: string): Promise<PropertyViewResult> {
  return apiRequest<PropertyViewResult>(`/properties/${encodeURIComponent(propertyId)}/views`, {
    method: 'POST',
  });
}

export type { FavoriteItem, RecentlyViewedItem };
