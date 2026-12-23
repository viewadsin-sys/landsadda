import type {
  PropertyDeleteResult,
  SavedSearchFilters,
  SavedSearchSummary,
} from '@landsadda/shared-types';
import type { AuditLogEntry, AuthenticatedUser } from '../auth/auth.types';
import type { PropertyListPage, PropertyService } from '../properties/properties.types';

export interface SavedSearchRecord {
  id: string;
  userId: string;
  name: string;
  filters: SavedSearchFilters;
  alertEnabled: boolean;
  lastNotifiedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateSavedSearchData {
  userId: string;
  name: string;
  filters: SavedSearchFilters;
  alertEnabled: boolean;
}

export interface UpdateSavedSearchData {
  name?: string;
  filters?: SavedSearchFilters;
  alertEnabled?: boolean;
}

export interface SavedSearchRepository {
  listByUser(
    userId: string,
    page: number,
    limit: number,
  ): Promise<{ items: SavedSearchRecord[]; total: number }>;
  countByUser(userId: string): Promise<number>;
  findById(userId: string, id: string): Promise<SavedSearchRecord | null>;
  create(data: CreateSavedSearchData): Promise<SavedSearchRecord>;
  update(
    userId: string,
    id: string,
    data: UpdateSavedSearchData,
  ): Promise<SavedSearchRecord | null>;
  delete(userId: string, id: string): Promise<boolean>;
  recordAuditLog(entry: AuditLogEntry): Promise<void>;
}

export interface SavedSearchServiceOptions {
  repository: SavedSearchRepository;
  propertyService: PropertyService;
  now?: () => Date;
}

export interface SavedSearchListPage {
  items: SavedSearchSummary[];
  total: number;
  page: number;
  limit: number;
}

export interface SavedSearchService {
  list(user: AuthenticatedUser, page: number, limit: number): Promise<SavedSearchListPage>;
  get(user: AuthenticatedUser, id: string): Promise<SavedSearchSummary>;
  create(
    user: AuthenticatedUser,
    input: { name: string; filters: SavedSearchFilters; alertEnabled: boolean },
  ): Promise<SavedSearchSummary>;
  update(
    user: AuthenticatedUser,
    id: string,
    input: { name?: string; filters?: SavedSearchFilters; alertEnabled?: boolean },
  ): Promise<SavedSearchSummary>;
  remove(user: AuthenticatedUser, id: string): Promise<PropertyDeleteResult>;
  run(
    user: AuthenticatedUser,
    id: string,
    page: number,
    limit: number,
  ): Promise<PropertyListPage>;
}
