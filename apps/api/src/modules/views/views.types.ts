import type { PropertyViewResult, RecentlyViewedItem } from '@landsadda/shared-types';
import type { PropertyViewInput } from '@landsadda/validation';
import type { AuthenticatedUser, RequestContext } from '../auth/auth.types';
import type { PropertyRecord, PropertyRepository } from '../properties/properties.types';

export interface NewPropertyViewData {
  propertyId: string;
  userId: string | null;
  visitorId: string | null;
  ipHash: string | null;
  userAgent: string | null;
  referrer: string | null;
  viewedAt: Date;
}

export interface RecentlyViewedRecord {
  viewedAt: Date;
  property: PropertyRecord;
}

export interface ViewRepository {
  recordView(data: NewPropertyViewData): Promise<void>;
  /** Latest view per published property, newest first. */
  listRecentlyViewed(userId: string, limit: number): Promise<RecentlyViewedRecord[]>;
}

export interface ViewServiceOptions {
  repository: ViewRepository;
  propertyRepository: PropertyRepository;
  now?: () => Date;
}

export interface ViewService {
  recordView(
    propertyId: string,
    input: PropertyViewInput,
    context: RequestContext,
    user: AuthenticatedUser | null,
  ): Promise<PropertyViewResult>;
  listRecentlyViewed(user: AuthenticatedUser, limit: number): Promise<RecentlyViewedItem[]>;
}
