import type {
  DeveloperDeleteResult,
  DeveloperDetail,
  DeveloperSummary,
} from '@landsadda/shared-types';
import type {
  CreateDeveloperInput,
  DeveloperListQuery,
  UpdateDeveloperInput,
} from '@landsadda/validation';
import type { AuditLogEntry, AuthenticatedUser } from '../auth/auth.types';

export interface DeveloperRecord {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  logoUrl: string | null;
  coverImageUrl: string | null;
  websiteUrl: string | null;
  email: string | null;
  phone: string | null;
  foundedYear: number | null;
  headquarters: string | null;
  isFeatured: boolean;
  isActive: boolean;
  seoTitle: string | null;
  seoDescription: string | null;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface DeveloperListFilters {
  q?: string;
  featured?: boolean;
  page: number;
  limit: number;
}

export interface DeveloperListResult {
  items: DeveloperRecord[];
  total: number;
  page: number;
  limit: number;
}

export interface CreateDeveloperData {
  name: string;
  slug: string;
  description: string | null;
  logoUrl: string | null;
  coverImageUrl: string | null;
  websiteUrl: string | null;
  email: string | null;
  phone: string | null;
  foundedYear: number | null;
  headquarters: string | null;
  isFeatured: boolean;
  isActive: boolean;
  seoTitle: string | null;
  seoDescription: string | null;
}

export interface DeveloperUpdateData {
  name?: string;
  slug?: string;
  description?: string | null;
  logoUrl?: string | null;
  coverImageUrl?: string | null;
  websiteUrl?: string | null;
  email?: string | null;
  phone?: string | null;
  foundedYear?: number | null;
  headquarters?: string | null;
  isFeatured?: boolean;
  isActive?: boolean;
  seoTitle?: string | null;
  seoDescription?: string | null;
}

export interface DeveloperRepository {
  listDevelopers(filters: DeveloperListFilters): Promise<DeveloperListResult>;
  findDeveloperById(id: string): Promise<DeveloperRecord | null>;
  /** Active, non-deleted developer by slug. */
  findDeveloperBySlug(slug: string): Promise<DeveloperRecord | null>;
  slugExists(slug: string): Promise<boolean>;
  createDeveloper(data: CreateDeveloperData): Promise<DeveloperRecord>;
  updateDeveloper(id: string, data: DeveloperUpdateData): Promise<DeveloperRecord>;
  softDeleteDeveloper(id: string, deletedAt: Date): Promise<void>;
  countProperties(developerId: string): Promise<number>;
  countPublishedProperties(developerId: string): Promise<number>;
  recordAuditLog(entry: AuditLogEntry): Promise<void>;
}

export interface DeveloperServiceOptions {
  repository: DeveloperRepository;
  now?: () => Date;
}

export interface DeveloperListPage {
  items: DeveloperSummary[];
  total: number;
  page: number;
  limit: number;
}

export interface DeveloperService {
  listPublic(query: DeveloperListQuery): Promise<DeveloperListPage>;
  getPublicBySlug(slug: string): Promise<DeveloperDetail>;
  getManagedById(id: string): Promise<DeveloperDetail>;
  createDeveloper(user: AuthenticatedUser, input: CreateDeveloperInput): Promise<DeveloperDetail>;
  updateDeveloper(
    user: AuthenticatedUser,
    id: string,
    input: UpdateDeveloperInput,
  ): Promise<DeveloperDetail>;
  deleteDeveloper(user: AuthenticatedUser, id: string): Promise<DeveloperDeleteResult>;
}
