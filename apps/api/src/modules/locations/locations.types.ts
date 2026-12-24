import type {
  LocationDeleteResult,
  LocationDetail,
  LocationSummary,
  LocationTreeNode,
  LocationTypeValue,
} from '@landsadda/shared-types';
import type {
  CreateLocationInput,
  LocationListQuery,
  UpdateLocationInput,
} from '@landsadda/validation';
import type { AuditLogEntry, AuthenticatedUser } from '../auth/auth.types';

export interface LocationRecord {
  id: string;
  parentId: string | null;
  name: string;
  slug: string;
  type: LocationTypeValue;
  description: string | null;
  featuredImageUrl: string | null;
  latitude: number | null;
  longitude: number | null;
  isFeatured: boolean;
  isActive: boolean;
  seoTitle: string | null;
  seoDescription: string | null;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface LocationListFilters {
  type?: LocationTypeValue;
  parentId?: string;
  featured?: boolean;
  q?: string;
  page: number;
  limit: number;
}

export interface LocationListResult {
  items: LocationRecord[];
  total: number;
  page: number;
  limit: number;
}

export interface CreateLocationData {
  parentId: string | null;
  name: string;
  slug: string;
  type: LocationTypeValue;
  description: string | null;
  featuredImageUrl: string | null;
  latitude: number | null;
  longitude: number | null;
  isFeatured: boolean;
  isActive: boolean;
  seoTitle: string | null;
  seoDescription: string | null;
}

export interface LocationUpdateData {
  parentId?: string | null;
  name?: string;
  slug?: string;
  type?: LocationTypeValue;
  description?: string | null;
  featuredImageUrl?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  isFeatured?: boolean;
  isActive?: boolean;
  seoTitle?: string | null;
  seoDescription?: string | null;
}

export interface LocationRepository {
  listLocations(filters: LocationListFilters): Promise<LocationListResult>;
  /** All locations that are not soft-deleted, including inactive ones. */
  listAllNonDeleted(): Promise<LocationRecord[]>;
  findLocationById(id: string): Promise<LocationRecord | null>;
  /** Active, non-deleted location by slug. */
  findLocationBySlug(slug: string): Promise<LocationRecord | null>;
  slugExists(slug: string): Promise<boolean>;
  createLocation(data: CreateLocationData): Promise<LocationRecord>;
  updateLocation(id: string, data: LocationUpdateData): Promise<LocationRecord>;
  softDeleteLocation(id: string, deletedAt: Date): Promise<void>;
  countProperties(locationIds: string[]): Promise<number>;
  countPublishedProperties(locationIds: string[]): Promise<number>;
  recordAuditLog(entry: AuditLogEntry): Promise<void>;
}

export interface LocationServiceOptions {
  repository: LocationRepository;
  now?: () => Date;
}

export interface LocationListPage {
  items: LocationSummary[];
  total: number;
  page: number;
  limit: number;
}

export interface LocationService {
  listPublic(query: LocationListQuery): Promise<LocationListPage>;
  listFeatured(limit: number): Promise<LocationSummary[]>;
  getTree(): Promise<LocationTreeNode[]>;
  getPublicBySlug(slug: string): Promise<LocationDetail>;
  getManagedById(id: string): Promise<LocationDetail>;
  createLocation(user: AuthenticatedUser, input: CreateLocationInput): Promise<LocationDetail>;
  updateLocation(
    user: AuthenticatedUser,
    id: string,
    input: UpdateLocationInput,
  ): Promise<LocationDetail>;
  deleteLocation(user: AuthenticatedUser, id: string): Promise<LocationDeleteResult>;
}
