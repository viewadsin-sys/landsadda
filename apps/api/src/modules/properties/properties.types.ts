import type {
  ApprovalTypeValue,
  AreaUnitValue,
  FacingValue,
  ListingTypeValue,
  PropertyCategoryValue,
  PropertyDeleteResult,
  PropertyDetail,
  PropertySortValue,
  PropertyStatusValue,
  PropertySummary,
} from '@landsadda/shared-types';
import type {
  CreatePropertyInput,
  UpdatePropertyInput,
} from '@landsadda/validation';
import type { UserStatus } from '@prisma/client';
import type { AuditLogEntry, AuthenticatedUser } from '../auth/auth.types';

export interface PropertyTypeLookup {
  id: string;
  name: string;
  slug: string;
  category: PropertyCategoryValue;
  isActive: boolean;
}

export interface LocationLookup {
  id: string;
  parentId: string | null;
  name: string;
  slug: string;
  isActive: boolean;
  deletedAt: Date | null;
}

export interface DeveloperLookup {
  id: string;
  name: string;
  slug: string;
  isActive: boolean;
  deletedAt: Date | null;
}

export interface AmenityLookup {
  id: string;
  name: string;
  slug: string;
  icon: string | null;
  category: string | null;
  isActive: boolean;
}

export interface PropertyImageRecord {
  id: string;
  url: string;
  cloudinaryPublicId: string | null;
  altText: string | null;
  caption: string | null;
  width: number | null;
  height: number | null;
  isPrimary: boolean;
  sortOrder: number;
}

export interface PropertySpecRecord {
  id: string;
  name: string;
  value: string;
  sortOrder: number;
}

export interface PropertyTypeRefRecord {
  id: string;
  name: string;
  slug: string;
}

export interface LocationRefRecord {
  id: string;
  name: string;
  slug: string;
}

export interface DeveloperRefRecord {
  id: string;
  name: string;
  slug: string;
}

export interface AmenityRefRecord {
  id: string;
  name: string;
  slug: string;
  icon: string | null;
}

export interface UserRefRecord {
  id: string;
  name: string;
}

/** Internal property record. Money and area are numbers after repository mapping. */
export interface PropertyRecord {
  id: string;
  title: string;
  slug: string;
  description: string;
  propertyTypeId: string;
  category: PropertyCategoryValue;
  listingType: ListingTypeValue;
  price: number;
  pricePerSqYard: number | null;
  area: number;
  areaUnit: AreaUnitValue;
  locationId: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  facing: FacingValue | null;
  approvalType: ApprovalTypeValue;
  reraNumber: string | null;
  developerId: string | null;
  videoUrl: string | null;
  isFeatured: boolean;
  seoTitle: string | null;
  seoDescription: string | null;
  status: PropertyStatusValue;
  rejectionReason: string | null;
  submittedAt: Date | null;
  approvedAt: Date | null;
  rejectedAt: Date | null;
  publishedAt: Date | null;
  soldOrRentedAt: Date | null;
  createdById: string | null;
  assignedAgentId: string | null;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  propertyType: PropertyTypeRefRecord;
  location: LocationRefRecord;
  developer: DeveloperRefRecord | null;
  createdBy: UserRefRecord | null;
  assignedAgent: UserRefRecord | null;
  images: PropertyImageRecord[];
  specifications: PropertySpecRecord[];
  amenities: AmenityRefRecord[];
}

export interface PropertySpecificationWrite {
  name: string;
  value: string;
  sortOrder: number;
}

export interface CreatePropertyData {
  title: string;
  slug: string;
  description: string;
  propertyTypeId: string;
  listingType: ListingTypeValue;
  price: number;
  pricePerSqYard: number | null;
  area: number;
  areaUnit: AreaUnitValue;
  locationId: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  facing: FacingValue | null;
  approvalType: ApprovalTypeValue;
  reraNumber: string | null;
  developerId: string | null;
  videoUrl: string | null;
  isFeatured: boolean;
  seoTitle: string | null;
  seoDescription: string | null;
  createdById: string;
  amenityIds: string[];
  specifications: PropertySpecificationWrite[];
}

export interface PropertyUpdateData {
  title?: string;
  description?: string;
  propertyTypeId?: string;
  listingType?: ListingTypeValue;
  price?: number;
  pricePerSqYard?: number | null;
  area?: number;
  areaUnit?: AreaUnitValue;
  locationId?: string;
  address?: string;
  latitude?: number | null;
  longitude?: number | null;
  facing?: FacingValue | null;
  approvalType?: ApprovalTypeValue;
  reraNumber?: string | null;
  developerId?: string | null;
  videoUrl?: string | null;
  isFeatured?: boolean;
  seoTitle?: string | null;
  seoDescription?: string | null;
  amenityIds?: string[];
  specifications?: PropertySpecificationWrite[];
  status?: PropertyStatusValue;
  rejectionReason?: string | null;
  submittedAt?: Date | null;
  approvedAt?: Date | null;
  rejectedAt?: Date | null;
  publishedAt?: Date | null;
  soldOrRentedAt?: Date | null;
  assignedAgentId?: string | null;
}

export interface PropertyListFilters {
  q?: string;
  category?: PropertyCategoryValue;
  listingType?: ListingTypeValue;
  propertyTypeId?: string;
  locationId?: string;
  /** Matches any of these locations. Used for a location and its active children. */
  locationIds?: string[];
  developerId?: string;
  /** A property must have all of these amenity ids. */
  amenityIds?: string[];
  minPrice?: number;
  maxPrice?: number;
  minArea?: number;
  maxArea?: number;
  facing?: FacingValue;
  approvalType?: ApprovalTypeValue;
  status?: PropertyStatusValue;
  featured?: boolean;
  sort: PropertySortValue;
  page: number;
  limit: number;
}

export interface PropertyListResult {
  items: PropertyRecord[];
  total: number;
  page: number;
  limit: number;
}

export interface AssignableUser {
  id: string;
  name: string;
  email: string;
  status: UserStatus;
  deletedAt: Date | null;
  roles: string[];
}

export interface PublishedRanges {
  minPrice: number;
  maxPrice: number;
  minArea: number;
  maxArea: number;
}

export interface PublicPropertyListQuery {
  page: number;
  limit: number;
  sort: PropertySortValue;
  q?: string;
  category?: PropertyCategoryValue;
  listingType?: ListingTypeValue;
  propertyTypeId?: string;
  /** Property type slug. */
  type?: string;
  locationId?: string;
  /** Location slug. Also matches child locations. */
  location?: string;
  /** Developer slug. */
  developer?: string;
  /** Amenity slugs. A property must have all of them. */
  amenities?: string[];
  minPrice?: number;
  maxPrice?: number;
  minArea?: number;
  maxArea?: number;
  facing?: FacingValue;
  approvalType?: ApprovalTypeValue;
  featured?: boolean;
}

export interface PropertyRepository {
  createProperty(data: CreatePropertyData): Promise<PropertyRecord>;
  findPropertyById(id: string): Promise<PropertyRecord | null>;
  findPropertyBySlug(slug: string): Promise<PropertyRecord | null>;
  slugExists(slug: string): Promise<boolean>;
  listProperties(filters: PropertyListFilters): Promise<PropertyListResult>;
  updateProperty(id: string, data: PropertyUpdateData): Promise<PropertyRecord>;
  softDeleteProperty(id: string, deletedAt: Date): Promise<void>;
  findUserForAssignment(userId: string): Promise<AssignableUser | null>;
  recordAuditLog(entry: AuditLogEntry): Promise<void>;
  /** Active property type by slug. */
  findPropertyTypeBySlug(slug: string): Promise<PropertyTypeLookup | null>;
  /** Ids of an active location and its active children, or null when the slug is unknown. */
  findLocationIdsBySlug(slug: string): Promise<string[] | null>;
  /** Active, non-deleted developer id by slug. */
  findDeveloperIdBySlug(slug: string): Promise<string | null>;
  /** Ids for all slugs, or null when any slug is unknown or inactive. */
  findAmenityIdsBySlugs(slugs: string[]): Promise<string[] | null>;
  listPropertyTypes(): Promise<PropertyTypeLookup[]>;
  listAmenities(): Promise<AmenityLookup[]>;
  /** Price and area range of published properties. Null when no published property exists. */
  getPublishedRanges(): Promise<PublishedRanges | null>;
}

export interface PropertyServiceOptions {
  repository: PropertyRepository;
  now?: () => Date;
}

export interface PropertyListPage {
  items: PropertySummary[];
  total: number;
  page: number;
  limit: number;
}

export interface PropertyService {
  listPublic(query: PublicPropertyListQuery): Promise<PropertyListPage>;
  listFeatured(limit: number): Promise<PropertySummary[]>;
  listLatest(limit: number): Promise<PropertySummary[]>;
  getPublicBySlug(slug: string): Promise<PropertyDetail>;
  getManagedProperty(user: AuthenticatedUser, id: string): Promise<PropertyDetail>;
  createProperty(user: AuthenticatedUser, input: CreatePropertyInput): Promise<PropertyDetail>;
  updateProperty(
    user: AuthenticatedUser,
    id: string,
    input: UpdatePropertyInput,
  ): Promise<PropertyDetail>;
  deleteProperty(user: AuthenticatedUser, id: string): Promise<PropertyDeleteResult>;
  submitProperty(user: AuthenticatedUser, id: string): Promise<PropertyDetail>;
  approveProperty(user: AuthenticatedUser, id: string): Promise<PropertyDetail>;
  rejectProperty(user: AuthenticatedUser, id: string, reason: string): Promise<PropertyDetail>;
  publishProperty(user: AuthenticatedUser, id: string): Promise<PropertyDetail>;
  changeStatus(
    user: AuthenticatedUser,
    id: string,
    status: 'SOLD' | 'RENTED' | 'ARCHIVED',
  ): Promise<PropertyDetail>;
  assignAgent(
    user: AuthenticatedUser,
    id: string,
    agentId: string | null,
  ): Promise<PropertyDetail>;
}
