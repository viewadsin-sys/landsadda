import type {
  FavoriteAddResult,
  FavoriteItem,
  FavoriteRemoveResult,
} from '@landsadda/shared-types';
import type { AuditLogEntry, AuthenticatedUser } from '../auth/auth.types';
import type { PropertyRecord, PropertyRepository } from '../properties/properties.types';

export interface FavoriteRecord {
  userId: string;
  propertyId: string;
  createdAt: Date;
  property: PropertyRecord;
}

export interface FavoriteRepository {
  listFavorites(
    userId: string,
    page: number,
    limit: number,
  ): Promise<{ items: FavoriteRecord[]; total: number }>;
  addFavorite(
    userId: string,
    propertyId: string,
    createdAt: Date,
  ): Promise<{ favoritedAt: Date; created: boolean }>;
  removeFavorite(userId: string, propertyId: string): Promise<boolean>;
  recordAuditLog(entry: AuditLogEntry): Promise<void>;
}

export interface FavoriteServiceOptions {
  repository: FavoriteRepository;
  propertyRepository: PropertyRepository;
  now?: () => Date;
}

export interface FavoriteListPage {
  items: FavoriteItem[];
  total: number;
  page: number;
  limit: number;
}

export interface FavoriteService {
  list(user: AuthenticatedUser, page: number, limit: number): Promise<FavoriteListPage>;
  add(user: AuthenticatedUser, propertyId: string): Promise<FavoriteAddResult>;
  remove(user: AuthenticatedUser, propertyId: string): Promise<FavoriteRemoveResult>;
}
