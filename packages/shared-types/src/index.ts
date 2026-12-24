/**
 * Shared API contracts for LANDSADDA.
 *
 * Keep this package free of runtime dependencies so that both the Express API
 * and the React app can import the same contracts.
 */

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface ApiMeta {
  requestId: string;
  timestamp: string;
  pagination?: PaginationMeta;
}

export interface ApiSuccess<T> {
  success: true;
  data: T;
  meta: ApiMeta;
}

export interface ApiErrorBody {
  code: string;
  message: string;
  details?: unknown;
}

export interface ApiFailure {
  success: false;
  error: ApiErrorBody;
  meta: ApiMeta;
}

export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;

/* -------------------------------------------------------------------------- */
/*                                   Health                                   */
/* -------------------------------------------------------------------------- */

export type DependencyState = 'up' | 'down' | 'skipped';

export interface DependencyHealth {
  status: DependencyState;
  /** Round-trip check time in milliseconds. Null when the check was skipped. */
  latencyMs: number | null;
}

/** Payload of GET /api/v1/health (liveness). This check never touches the database. */
export interface LivenessPayload {
  status: 'ok';
  service: 'landsadda-api';
  version: string;
  environment: string;
  timestamp: string;
  uptimeSeconds: number;
}

/** Payload of GET /api/v1/health/ready (readiness). */
export interface ReadinessPayload {
  status: 'ok' | 'not_ready';
  version: string;
  timestamp: string;
  uptimeSeconds: number;
  checks: {
    database: DependencyHealth;
    redis: DependencyHealth;
  };
}

/**
 * Body of GET /api/v1/health/ready. HTTP status is 200 when ready and 503 when not.
 * It intentionally carries `data` even on 503 so monitors and the website can show
 * which dependency failed.
 */
export interface ReadinessResponse {
  success: boolean;
  data: ReadinessPayload;
  meta: ApiMeta;
}

/** Combined health view returned by the public website status card. */
export interface PlatformHealthOverview {
  liveness: LivenessPayload | null;
  readiness: ReadinessPayload | null;
  apiReachable: boolean;
  checkedAt: string;
}

/* -------------------------------------------------------------------------- */
/*                              Authentication                                */
/* -------------------------------------------------------------------------- */

export type UserStatusValue = 'ACTIVE' | 'INACTIVE' | 'SUSPENDED' | 'PENDING_VERIFICATION';

export interface AuthRoleSummary {
  slug: string;
  name: string;
}

/** Safe user view returned by auth and profile endpoints. Never contains secrets. */
export interface AuthUser {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  status: UserStatusValue;
  emailVerifiedAt: string | null;
  phoneVerifiedAt: string | null;
  avatarUrl: string | null;
  bio: string | null;
  agencyName: string | null;
  agentTitle: string | null;
  agentLicenseNumber: string | null;
  agentSpecialties: string[] | null;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
  roles: AuthRoleSummary[];
  /** Effective permission list. `*` means every permission. */
  permissions: string[];
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  tokenType: 'Bearer';
  /** Lifetime of the access token in seconds. */
  accessTokenExpiresIn: number;
  /** ISO timestamp when the refresh token stops working. */
  refreshTokenExpiresAt: string;
}

export interface AuthSession {
  user: AuthUser;
  tokens: AuthTokens;
}

export interface LogoutResult {
  loggedOut: boolean;
}

export interface PasswordChangeResult {
  passwordChanged: boolean;
}

export interface RoleSummary {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  permissions: string[];
  isSystem: boolean;
}

/* -------------------------------------------------------------------------- */
/*                          OTP and password recovery                          */
/* -------------------------------------------------------------------------- */

export type OtpChannelValue = 'EMAIL' | 'SMS';

export type OtpPurposeValue =
  | 'EMAIL_VERIFICATION'
  | 'PHONE_VERIFICATION'
  | 'PASSWORD_RESET'
  | 'LOGIN';

export interface OtpRequestResult {
  requested: true;
  expiresInSeconds: number;
  /**
   * Only returned outside production when the server is configured to expose
   * development codes. No email or SMS provider is connected yet.
   */
  devCode?: string;
}

export interface OtpVerifyResult {
  verified: true;
  purpose: OtpPurposeValue;
  user: AuthUser;
  /** Present only for the LOGIN purpose. */
  tokens?: AuthTokens;
}

export interface PasswordResetResult {
  passwordReset: boolean;
}

/* -------------------------------------------------------------------------- */
/*                                 Properties                                 */
/* -------------------------------------------------------------------------- */

export type PropertyCategoryValue =
  | 'OPEN_PLOTS'
  | 'VILLA_PLOTS'
  | 'VILLAS'
  | 'APARTMENTS'
  | 'COMMERCIAL_PROPERTIES'
  | 'AGRICULTURAL_LAND';

export type ListingTypeValue = 'SALE' | 'RENT';

export type PropertyStatusValue =
  | 'DRAFT'
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'REJECTED'
  | 'PUBLISHED'
  | 'SOLD'
  | 'RENTED'
  | 'ARCHIVED';

export type AreaUnitValue = 'SQ_YARD' | 'SQ_FT' | 'SQ_METER' | 'ACRE' | 'HECTARE' | 'GUNTA';

export type FacingValue =
  | 'EAST'
  | 'WEST'
  | 'NORTH'
  | 'SOUTH'
  | 'NORTH_EAST'
  | 'NORTH_WEST'
  | 'SOUTH_EAST'
  | 'SOUTH_WEST';

export type ApprovalTypeValue = 'HMDA' | 'DTCP' | 'RERA' | 'OTHER' | 'NOT_SPECIFIED';

export type PropertySortValue =
  | 'newest'
  | 'oldest'
  | 'price_asc'
  | 'price_desc'
  | 'area_asc'
  | 'area_desc'
  | 'price_per_sq_yard_asc'
  | 'price_per_sq_yard_desc';

export interface PropertyTypeRef {
  id: string;
  name: string;
  slug: string;
}

export interface LocationRef {
  id: string;
  name: string;
  slug: string;
}

export interface DeveloperRef {
  id: string;
  name: string;
  slug: string;
}

export interface PropertyImageSummary {
  id: string;
  url: string;
  altText: string | null;
  caption: string | null;
  width: number | null;
  height: number | null;
  isPrimary: boolean;
  sortOrder: number;
}

export interface PropertyAmenitySummary {
  id: string;
  name: string;
  slug: string;
  icon: string | null;
}

export interface PropertySpecificationSummary {
  id: string;
  name: string;
  value: string;
  sortOrder: number;
}

export interface PropertySummary {
  id: string;
  title: string;
  slug: string;
  category: PropertyCategoryValue;
  listingType: ListingTypeValue;
  status: PropertyStatusValue;
  price: number;
  pricePerSqYard: number | null;
  area: number;
  areaUnit: AreaUnitValue;
  address: string;
  propertyType: PropertyTypeRef;
  location: LocationRef;
  developer: DeveloperRef | null;
  isFeatured: boolean;
  primaryImage: PropertyImageSummary | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PropertyDetail extends PropertySummary {
  description: string;
  propertyTypeId: string;
  locationId: string;
  developerId: string | null;
  latitude: number | null;
  longitude: number | null;
  facing: FacingValue | null;
  approvalType: ApprovalTypeValue;
  reraNumber: string | null;
  videoUrl: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  rejectionReason: string | null;
  submittedAt: string | null;
  approvedAt: string | null;
  rejectedAt: string | null;
  soldOrRentedAt: string | null;
  createdBy: { id: string; name: string } | null;
  assignedAgent: { id: string; name: string } | null;
  images: PropertyImageSummary[];
  amenities: PropertyAmenitySummary[];
  specifications: PropertySpecificationSummary[];
}

export interface PropertyDeleteResult {
  deleted: boolean;
}

/* -------------------------------------------------------------------------- */
/*                            Property media                                  */
/* -------------------------------------------------------------------------- */

export type DocumentTypeValue =
  | 'BROCHURE'
  | 'APPROVAL_CERTIFICATE'
  | 'LAYOUT_PLAN'
  | 'FLOOR_PLAN'
  | 'LEGAL_DOCUMENT'
  | 'OTHER';

export interface PropertyDocumentSummary {
  id: string;
  propertyId: string;
  title: string;
  type: DocumentTypeValue;
  isPublic: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentDownloadResult {
  /** Direct URL for public documents, or a short-lived signed URL for private documents. */
  url: string;
  /** Lifetime of a signed private URL in seconds. Null for public documents. */
  expiresInSeconds: number | null;
}

export interface MediaDeleteResult {
  deleted: boolean;
}

/* -------------------------------------------------------------------------- */
/*                          Favorites and saved searches                      */
/* -------------------------------------------------------------------------- */

export interface FavoriteItem {
  favoritedAt: string;
  property: PropertySummary;
}

export interface FavoriteAddResult {
  favorited: boolean;
  favoritedAt: string;
  /** False when the property was already in the user's favorites. */
  created: boolean;
}

export interface FavoriteRemoveResult {
  /** False when the property was not in the user's favorites. */
  removed: boolean;
}

export interface SavedSearchFilters {
  q?: string;
  category?: PropertyCategoryValue;
  listingType?: ListingTypeValue;
  propertyTypeId?: string;
  /** Property type slug, for example "open-plots". */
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
  sort?: PropertySortValue;
}

export interface SavedSearchSummary {
  id: string;
  name: string;
  filters: SavedSearchFilters;
  alertEnabled: boolean;
  lastNotifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/* -------------------------------------------------------------------------- */
/*                                 Locations                                  */
/* -------------------------------------------------------------------------- */

export type LocationTypeValue =
  | 'COUNTRY'
  | 'STATE'
  | 'DISTRICT'
  | 'CITY'
  | 'MANDAL'
  | 'LOCALITY'
  | 'VILLAGE'
  | 'NEIGHBORHOOD';

export interface LocationBreadcrumb {
  id: string;
  name: string;
  slug: string;
  type: LocationTypeValue;
}

export interface LocationSummary {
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
  createdAt: string;
  updatedAt: string;
}

export interface LocationChildSummary {
  id: string;
  name: string;
  slug: string;
  type: LocationTypeValue;
  isFeatured: boolean;
  isActive: boolean;
}

export interface LocationDetail extends LocationSummary {
  /** Root to current location. */
  breadcrumbs: LocationBreadcrumb[];
  children: LocationChildSummary[];
  /** Published properties in this location and its active child locations. */
  publishedPropertyCount: number;
}

export interface LocationTreeNode {
  id: string;
  name: string;
  slug: string;
  type: LocationTypeValue;
  isFeatured: boolean;
  children: LocationTreeNode[];
}

export interface LocationDeleteResult {
  deleted: boolean;
}

/* -------------------------------------------------------------------------- */
/*                                Developers                                  */
/* -------------------------------------------------------------------------- */

export interface DeveloperSummary {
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
  createdAt: string;
  updatedAt: string;
}

export interface DeveloperDetail extends DeveloperSummary {
  /** Published properties with this developer. */
  publishedPropertyCount: number;
}

export interface DeveloperDeleteResult {
  deleted: boolean;
}

/* -------------------------------------------------------------------------- */
/*                          Search and autocomplete                           */
/* -------------------------------------------------------------------------- */

export interface LocationSuggestion {
  id: string;
  name: string;
  slug: string;
  type: LocationTypeValue;
  /** Root to the location, separated by " > ". */
  path: string;
}

export interface PropertySuggestion {
  id: string;
  title: string;
  slug: string;
  price: number;
  listingType: ListingTypeValue;
  category: PropertyCategoryValue;
  location: LocationRef;
  primaryImageUrl: string | null;
}

export interface SearchAutocompleteResult {
  query: string;
  locations: LocationSuggestion[];
  properties: PropertySuggestion[];
}

export interface FilterOption<T extends string = string> {
  value: T;
  label: string;
}

export interface SearchFilterOptions {
  categories: FilterOption<PropertyCategoryValue>[];
  listingTypes: FilterOption<ListingTypeValue>[];
  facings: FilterOption<FacingValue>[];
  approvalTypes: FilterOption<ApprovalTypeValue>[];
  sortOptions: FilterOption<PropertySortValue>[];
  propertyTypes: Array<{
    id: string;
    name: string;
    slug: string;
    category: PropertyCategoryValue;
  }>;
  locations: Array<{
    id: string;
    name: string;
    slug: string;
    type: LocationTypeValue;
    parentId: string | null;
  }>;
  amenities: Array<{
    id: string;
    name: string;
    slug: string;
    icon: string | null;
    category: string | null;
  }>;
  /** Minimum and maximum price of published properties. Null when none exist. */
  priceRange: { min: number; max: number } | null;
  /** Minimum and maximum area of published properties. Null when none exist. */
  areaRange: { min: number; max: number } | null;
}

/* -------------------------------------------------------------------------- */
/*                          Enquiries, leads and views                        */
/* -------------------------------------------------------------------------- */

export type EnquirySourceValue =
  | 'PROPERTY_PAGE'
  | 'CONTACT_PAGE'
  | 'HOMEPAGE_CTA'
  | 'WHATSAPP'
  | 'PHONE'
  | 'WALK_IN'
  | 'REFERRAL'
  | 'OTHER';

export type EnquiryStatusValue =
  | 'NEW'
  | 'CONTACTED'
  | 'FOLLOW_UP'
  | 'INTERESTED'
  | 'CONVERTED'
  | 'CLOSED';

export type LeadStatusValue =
  | 'NEW'
  | 'CONTACTED'
  | 'FOLLOW_UP'
  | 'INTERESTED'
  | 'CONVERTED'
  | 'CLOSED';

export type LeadPriorityValue = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';

export type ActivityTypeValue =
  | 'NOTE'
  | 'CALL'
  | 'EMAIL'
  | 'WHATSAPP'
  | 'MEETING'
  | 'SITE_VISIT'
  | 'FOLLOW_UP'
  | 'STATUS_CHANGE'
  | 'ASSIGNMENT';

export type NotificationTypeValue =
  | 'ENQUIRY_RECEIVED'
  | 'ENQUIRY_ASSIGNED'
  | 'PROPERTY_SUBMITTED'
  | 'PROPERTY_APPROVED'
  | 'PROPERTY_REJECTED'
  | 'PROPERTY_PUBLISHED'
  | 'SYSTEM';

export interface LeadUserRef {
  id: string;
  name: string;
  email: string;
}

export interface EnquiryLeadSummary {
  id: string;
  status: LeadStatusValue;
  priority: LeadPriorityValue;
  assignedAgent: LeadUserRef | null;
}

/** Safe enquiry view for the visitor who created it. Never contains IP or user-agent data. */
export interface EnquirySummary {
  id: string;
  propertyId: string | null;
  propertyReference: string | null;
  source: EnquirySourceValue;
  status: EnquiryStatusValue;
  name: string;
  phone: string;
  email: string;
  message: string;
  createdAt: string;
  updatedAt: string;
  property: PropertySummary | null;
  lead: EnquiryLeadSummary | null;
}

/** Response of POST /enquiries. */
export interface EnquiryCreateResult {
  id: string;
  leadId: string;
  propertyId: string | null;
  propertyReference: string | null;
  source: EnquirySourceValue;
  status: EnquiryStatusValue;
  name: string;
  email: string;
  phone: string;
  message: string;
  createdAt: string;
}

export interface LeadActivitySummary {
  id: string;
  leadId: string;
  actor: LeadUserRef | null;
  type: ActivityTypeValue;
  note: string | null;
  dueAt: string | null;
  completedAt: string | null;
  createdAt: string;
}

export interface LeadEnquirySummary {
  id: string;
  propertyId: string | null;
  propertyReference: string | null;
  source: EnquirySourceValue;
  status: EnquiryStatusValue;
  name: string;
  email: string;
  phone: string;
  message: string;
  userId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface LeadSummary {
  id: string;
  enquiryId: string;
  propertyId: string | null;
  property: PropertySummary | null;
  status: LeadStatusValue;
  priority: LeadPriorityValue;
  assignedAgent: LeadUserRef | null;
  assignedBy: LeadUserRef | null;
  assignedAt: string | null;
  convertedAt: string | null;
  closedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface LeadDetail extends LeadSummary {
  enquiry: LeadEnquirySummary;
  activities: LeadActivitySummary[];
}

/** Full admin view of an enquiry, including its lead and follow-up history. */
export interface EnquiryAdminDetail {
  id: string;
  propertyId: string | null;
  propertyReference: string | null;
  source: EnquirySourceValue;
  status: EnquiryStatusValue;
  name: string;
  email: string;
  phone: string;
  message: string;
  userId: string | null;
  createdAt: string;
  updatedAt: string;
  property: PropertySummary | null;
  user: LeadUserRef | null;
  lead: LeadDetail | null;
}

export interface PropertyViewResult {
  recorded: true;
  viewedAt: string;
}

export interface RecentlyViewedItem {
  viewedAt: string;
  property: PropertySummary;
}

export interface NotificationItem {
  id: string;
  type: NotificationTypeValue;
  title: string;
  message: string;
  data: Record<string, unknown> | null;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationReadAllResult {
  updated: number;
}
