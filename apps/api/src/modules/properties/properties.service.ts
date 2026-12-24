import type {
  PropertyDeleteResult,
  PropertyDetail,
  PropertyImageSummary,
  PropertySummary,
} from '@landsadda/shared-types';
import type {
  CreatePropertyInput,
  PropertySpecificationInput,
  UpdatePropertyInput,
} from '@landsadda/validation';
import { logger } from '../../config/logger';
import { AppError } from '../../utils/app-error';
import { hasPermission } from '../auth/auth.permissions';
import type { AuditLogEntry, AuthenticatedUser } from '../auth/auth.types';
import type {
  PropertyRecord,
  PropertyRepository,
  PropertyService,
  PropertyServiceOptions,
  PropertySpecificationWrite,
  PublicPropertyListQuery,
} from './properties.types';

const SLUG_MAX_LENGTH = 180;
const SLUG_ATTEMPTS = 50;
const AGENT_ROLE_SLUG = 'agent';

function slugify(title: string): string {
  const slug = title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, SLUG_MAX_LENGTH)
    .replace(/-+$/g, '');

  return slug.length > 0 ? slug : 'property';
}

function toImageSummary(image: PropertyRecord['images'][number]): PropertyImageSummary {
  return {
    id: image.id,
    url: image.url,
    altText: image.altText,
    caption: image.caption,
    width: image.width,
    height: image.height,
    isPrimary: image.isPrimary,
    sortOrder: image.sortOrder,
  };
}

function primaryImageOf(record: PropertyRecord): PropertyImageSummary | null {
  const primary = record.images.find((image) => image.isPrimary) ?? record.images[0];
  return primary ? toImageSummary(primary) : null;
}

export function toPropertySummary(record: PropertyRecord): PropertySummary {
  return {
    id: record.id,
    title: record.title,
    slug: record.slug,
    category: record.category,
    listingType: record.listingType,
    status: record.status,
    price: record.price,
    pricePerSqYard: record.pricePerSqYard,
    area: record.area,
    areaUnit: record.areaUnit,
    address: record.address,
    propertyType: record.propertyType,
    location: record.location,
    developer: record.developer,
    isFeatured: record.isFeatured,
    primaryImage: primaryImageOf(record),
    publishedAt: record.publishedAt?.toISOString() ?? null,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

function toDetail(record: PropertyRecord): PropertyDetail {
  return {
    ...toPropertySummary(record),
    description: record.description,
    propertyTypeId: record.propertyTypeId,
    locationId: record.locationId,
    developerId: record.developerId,
    latitude: record.latitude,
    longitude: record.longitude,
    facing: record.facing,
    approvalType: record.approvalType,
    reraNumber: record.reraNumber,
    videoUrl: record.videoUrl,
    seoTitle: record.seoTitle,
    seoDescription: record.seoDescription,
    rejectionReason: record.rejectionReason,
    submittedAt: record.submittedAt?.toISOString() ?? null,
    approvedAt: record.approvedAt?.toISOString() ?? null,
    rejectedAt: record.rejectedAt?.toISOString() ?? null,
    soldOrRentedAt: record.soldOrRentedAt?.toISOString() ?? null,
    createdBy: record.createdBy,
    assignedAgent: record.assignedAgent,
    images: record.images.map(toImageSummary),
    amenities: record.amenities,
    specifications: record.specifications,
  };
}

function mapSpecifications(
  input: PropertySpecificationInput[] | undefined,
): PropertySpecificationWrite[] | undefined {
  if (input === undefined) {
    return undefined;
  }

  return input.map((spec, index) => ({
    name: spec.name,
    value: spec.value,
    sortOrder: spec.sortOrder ?? index,
  }));
}

function uniqueIds(ids: string[] | undefined): string[] | undefined {
  return ids === undefined ? undefined : [...new Set(ids)];
}

export function createPropertyService(options: PropertyServiceOptions): PropertyService {
  const { repository } = options;
  const now = options.now ?? ((): Date => new Date());

  const recordAudit = async (entry: AuditLogEntry): Promise<void> => {
    try {
      await repository.recordAuditLog(entry);
    } catch (error) {
      logger.warn({ err: error }, 'Failed to write property audit log entry');
    }
  };

  const uniqueSlug = async (title: string): Promise<string> => {
    const base = slugify(title);

    for (let attempt = 1; attempt <= SLUG_ATTEMPTS; attempt += 1) {
      const candidate = attempt === 1 ? base : `${base}-${attempt}`;

      if (!(await repository.slugExists(candidate))) {
        return candidate;
      }
    }

    throw new AppError(
      409,
      'SLUG_CONFLICT',
      'Could not generate a unique slug for this title. Change the title and try again.',
    );
  };

  const requireProperty = async (id: string): Promise<PropertyRecord> => {
    const property = await repository.findPropertyById(id);

    if (!property) {
      throw new AppError(404, 'PROPERTY_NOT_FOUND', 'Property was not found.');
    }

    return property;
  };

  const canEditProperty = (user: AuthenticatedUser, property: PropertyRecord): boolean =>
    hasPermission(user, 'properties.update') ||
    (hasPermission(user, 'properties.update.assigned') &&
      property.assignedAgentId === user.id);

  const canSubmitProperty = (user: AuthenticatedUser, property: PropertyRecord): boolean =>
    hasPermission(user, 'properties.submit') ||
    (hasPermission(user, 'properties.update.assigned') &&
      property.assignedAgentId === user.id);

  const checkStatus = (
    property: PropertyRecord,
    allowed: PropertyRecord['status'][],
    message: string,
  ): void => {
    if (!allowed.includes(property.status)) {
      throw new AppError(409, 'INVALID_STATUS_TRANSITION', message);
    }
  };

  const audit = (
    user: AuthenticatedUser,
    action: string,
    propertyId: string,
    newValues?: Record<string, unknown>,
  ): Promise<void> =>
    recordAudit({
      userId: user.id,
      action,
      entityType: 'property',
      entityId: propertyId,
      newValues: newValues ?? null,
    });

  return {
    async listPublic(query: PublicPropertyListQuery) {
      const empty = { items: [], total: 0, page: query.page, limit: query.limit };
      let propertyTypeId = query.propertyTypeId;
      let developerId: string | undefined;
      let locationIds: string[] | undefined;
      let amenityIds: string[] | undefined;

      if (query.type) {
        const type = await repository.findPropertyTypeBySlug(query.type);
        if (!type) return empty;
        propertyTypeId = type.id;
      }

      if (query.location) {
        const ids = await repository.findLocationIdsBySlug(query.location);
        if (!ids) return empty;
        locationIds = ids;
      }

      if (query.developer) {
        const id = await repository.findDeveloperIdBySlug(query.developer);
        if (!id) return empty;
        developerId = id;
      }

      if (query.amenities && query.amenities.length > 0) {
        const ids = await repository.findAmenityIdsBySlugs(query.amenities);
        if (!ids) return empty;
        amenityIds = ids;
      }

      const result = await repository.listProperties({
        q: query.q,
        category: query.category,
        listingType: query.listingType,
        propertyTypeId,
        locationId: query.locationId,
        locationIds,
        developerId,
        amenityIds,
        minPrice: query.minPrice,
        maxPrice: query.maxPrice,
        minArea: query.minArea,
        maxArea: query.maxArea,
        facing: query.facing,
        approvalType: query.approvalType,
        featured: query.featured,
        sort: query.sort,
        page: query.page,
        limit: query.limit,
        status: 'PUBLISHED',
      });

      return {
        items: result.items.map(toPropertySummary),
        total: result.total,
        page: result.page,
        limit: result.limit,
      };
    },

    async listFeatured(limit: number) {
      const result = await repository.listProperties({
        status: 'PUBLISHED',
        featured: true,
        sort: 'newest',
        page: 1,
        limit,
      });

      return result.items.map(toPropertySummary);
    },

    async listLatest(limit: number) {
      const result = await repository.listProperties({
        status: 'PUBLISHED',
        sort: 'newest',
        page: 1,
        limit,
      });

      return result.items.map(toPropertySummary);
    },

    async getPublicBySlug(slug: string) {
      const property = await repository.findPropertyBySlug(slug);

      if (!property || property.status !== 'PUBLISHED') {
        throw new AppError(404, 'PROPERTY_NOT_FOUND', 'Property was not found.');
      }

      return toDetail(property);
    },

    async getManagedProperty(user: AuthenticatedUser, id: string) {
      const property = await requireProperty(id);
      const canRead =
        hasPermission(user, 'properties.read') ||
        (hasPermission(user, 'properties.read.assigned') &&
          property.assignedAgentId === user.id);

      if (!canRead) {
        throw new AppError(403, 'FORBIDDEN', 'You do not have permission to do this.');
      }

      return toDetail(property);
    },

    async createProperty(user: AuthenticatedUser, input: CreatePropertyInput) {
      const slug = await uniqueSlug(input.title);
      const amenityIds = uniqueIds(input.amenityIds) ?? [];

      const record = await repository.createProperty({
        title: input.title,
        slug,
        description: input.description,
        propertyTypeId: input.propertyTypeId,
        listingType: input.listingType,
        price: input.price,
        pricePerSqYard: input.pricePerSqYard ?? null,
        area: input.area,
        areaUnit: input.areaUnit,
        locationId: input.locationId,
        address: input.address,
        latitude: input.latitude ?? null,
        longitude: input.longitude ?? null,
        facing: input.facing ?? null,
        approvalType: input.approvalType ?? 'NOT_SPECIFIED',
        reraNumber: input.reraNumber ?? null,
        developerId: input.developerId ?? null,
        videoUrl: input.videoUrl ?? null,
        isFeatured: false,
        seoTitle: input.seoTitle ?? null,
        seoDescription: input.seoDescription ?? null,
        createdById: user.id,
        amenityIds,
        specifications: mapSpecifications(input.specifications) ?? [],
      });

      await audit(user, 'property.created', record.id, {
        title: record.title,
        slug: record.slug,
        status: record.status,
      });

      return toDetail(record);
    },

    async updateProperty(user: AuthenticatedUser, id: string, input: UpdatePropertyInput) {
      const property = await requireProperty(id);

      if (!canEditProperty(user, property)) {
        throw new AppError(403, 'FORBIDDEN', 'You do not have permission to do this.');
      }

      const hasGlobalUpdate = hasPermission(user, 'properties.update');

      if (!hasGlobalUpdate) {
        checkStatus(
          property,
          ['DRAFT', 'PENDING_APPROVAL', 'REJECTED'],
          'This property cannot be edited in its current status.',
        );

        if (input.isFeatured !== undefined) {
          throw new AppError(403, 'FORBIDDEN', 'You do not have permission to do this.');
        }
      }

      const data: Parameters<PropertyRepository['updateProperty']>[1] = {};

      if (input.title !== undefined) data.title = input.title;
      if (input.description !== undefined) data.description = input.description;
      if (input.propertyTypeId !== undefined) data.propertyTypeId = input.propertyTypeId;
      if (input.listingType !== undefined) data.listingType = input.listingType;
      if (input.price !== undefined) data.price = input.price;
      if (input.pricePerSqYard !== undefined) data.pricePerSqYard = input.pricePerSqYard;
      if (input.area !== undefined) data.area = input.area;
      if (input.areaUnit !== undefined) data.areaUnit = input.areaUnit;
      if (input.locationId !== undefined) data.locationId = input.locationId;
      if (input.address !== undefined) data.address = input.address;
      if (input.latitude !== undefined) data.latitude = input.latitude;
      if (input.longitude !== undefined) data.longitude = input.longitude;
      if (input.facing !== undefined) data.facing = input.facing;
      if (input.approvalType !== undefined) data.approvalType = input.approvalType;
      if (input.reraNumber !== undefined) data.reraNumber = input.reraNumber;
      if (input.developerId !== undefined) data.developerId = input.developerId;
      if (input.videoUrl !== undefined) data.videoUrl = input.videoUrl;
      if (input.isFeatured !== undefined) data.isFeatured = input.isFeatured;
      if (input.seoTitle !== undefined) data.seoTitle = input.seoTitle;
      if (input.seoDescription !== undefined) data.seoDescription = input.seoDescription;
      if (input.amenityIds !== undefined) data.amenityIds = uniqueIds(input.amenityIds) ?? [];
      if (input.specifications !== undefined) {
        data.specifications = mapSpecifications(input.specifications) ?? [];
      }

      const updated = await repository.updateProperty(property.id, data);

      await audit(user, 'property.updated', property.id, { fields: Object.keys(data) });

      return toDetail(updated);
    },

    async deleteProperty(user: AuthenticatedUser, id: string): Promise<PropertyDeleteResult> {
      const property = await requireProperty(id);
      checkStatus(
        property,
        ['DRAFT', 'REJECTED', 'ARCHIVED'],
        'Only draft, rejected or archived properties can be deleted.',
      );

      await repository.softDeleteProperty(property.id, now());
      await audit(user, 'property.deleted', property.id, { status: property.status });

      return { deleted: true };
    },

    async submitProperty(user: AuthenticatedUser, id: string) {
      const property = await requireProperty(id);

      if (!canSubmitProperty(user, property)) {
        throw new AppError(403, 'FORBIDDEN', 'You do not have permission to do this.');
      }

      checkStatus(
        property,
        ['DRAFT', 'REJECTED'],
        'Only draft or rejected properties can be submitted for approval.',
      );

      const updated = await repository.updateProperty(property.id, {
        status: 'PENDING_APPROVAL',
        submittedAt: now(),
        rejectionReason: null,
        rejectedAt: null,
      });

      await audit(user, 'property.submitted', property.id, { status: 'PENDING_APPROVAL' });

      return toDetail(updated);
    },

    async approveProperty(user: AuthenticatedUser, id: string) {
      const property = await requireProperty(id);
      checkStatus(property, ['PENDING_APPROVAL'], 'Only properties pending approval can be approved.');

      const updated = await repository.updateProperty(property.id, {
        status: 'APPROVED',
        approvedAt: now(),
        rejectionReason: null,
        rejectedAt: null,
      });

      await audit(user, 'property.approved', property.id, { status: 'APPROVED' });

      return toDetail(updated);
    },

    async rejectProperty(user: AuthenticatedUser, id: string, reason: string) {
      const property = await requireProperty(id);
      checkStatus(property, ['PENDING_APPROVAL'], 'Only properties pending approval can be rejected.');

      const updated = await repository.updateProperty(property.id, {
        status: 'REJECTED',
        rejectedAt: now(),
        rejectionReason: reason,
      });

      await audit(user, 'property.rejected', property.id, { status: 'REJECTED', reason });

      return toDetail(updated);
    },

    async publishProperty(user: AuthenticatedUser, id: string) {
      const property = await requireProperty(id);
      checkStatus(property, ['APPROVED'], 'Only approved properties can be published.');

      const updated = await repository.updateProperty(property.id, {
        status: 'PUBLISHED',
        publishedAt: now(),
      });

      await audit(user, 'property.published', property.id, { status: 'PUBLISHED' });

      return toDetail(updated);
    },

    async changeStatus(user: AuthenticatedUser, id: string, status: 'SOLD' | 'RENTED' | 'ARCHIVED') {
      const property = await requireProperty(id);
      const changedAt = now();
      let data: Parameters<PropertyRepository['updateProperty']>[1];

      if (status === 'SOLD' || status === 'RENTED') {
        checkStatus(
          property,
          ['PUBLISHED'],
          `Only published properties can be marked as ${status.toLowerCase()}.`,
        );
        data = { status, soldOrRentedAt: changedAt };
      } else {
        checkStatus(
          property,
          ['APPROVED', 'PUBLISHED', 'SOLD', 'RENTED'],
          'This property cannot be archived in its current status.',
        );
        data = { status: 'ARCHIVED' };
      }

      const updated = await repository.updateProperty(property.id, data);

      await audit(user, 'property.status_changed', property.id, {
        from: property.status,
        to: status,
      });

      return toDetail(updated);
    },

    async assignAgent(user: AuthenticatedUser, id: string, agentId: string | null) {
      const property = await requireProperty(id);

      if (agentId !== null) {
        const agent = await repository.findUserForAssignment(agentId);

        if (!agent || agent.deletedAt) {
          throw new AppError(400, 'INVALID_AGENT', 'The selected agent does not exist.');
        }

        if (agent.status !== 'ACTIVE' || !agent.roles.includes(AGENT_ROLE_SLUG)) {
          throw new AppError(400, 'INVALID_AGENT', 'The selected user is not an active agent.');
        }
      }

      const updated = await repository.updateProperty(property.id, { assignedAgentId: agentId });

      await audit(user, 'property.assigned', property.id, { agentId });

      return toDetail(updated);
    },
  };
}
