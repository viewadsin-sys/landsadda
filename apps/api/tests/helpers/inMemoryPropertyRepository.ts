import { randomUUID } from 'node:crypto';
import { AppError } from '../../src/utils/app-error';
import type { AuditLogEntry } from '../../src/modules/auth/auth.types';
import type {
  AmenityLookup,
  AssignableUser,
  CreatePropertyData,
  DeveloperLookup,
  LocationLookup,
  PropertyListFilters,
  PropertyRecord,
  PropertyRepository,
  PropertyTypeLookup,
  PropertyUpdateData,
} from '../../src/modules/properties/properties.types';

export const PROPERTY_FIXTURES = {
  propertyTypes: {
    openPlots: '11111111-1111-4111-8111-111111111111',
    apartments: '11111111-1111-4111-8111-111111111112',
  },
  locations: {
    india: '22222222-2222-4222-8222-222222222226',
    telangana: '22222222-2222-4222-8222-222222222225',
    hyderabad: '22222222-2222-4222-8222-222222222221',
    shadnagar: '22222222-2222-4222-8222-222222222222',
    kadthal: '22222222-2222-4222-8222-222222222223',
  },
  developer: '33333333-3333-4333-8333-333333333331',
  amenities: {
    gatedCommunity: '44444444-4444-4444-8444-444444444441',
    waterSupply: '44444444-4444-4444-8444-444444444442',
  },
} as const;

export interface InMemoryPropertyRepository extends PropertyRepository {
  properties: PropertyRecord[];
  auditLogs: AuditLogEntry[];
  propertyTypes: PropertyTypeLookup[];
  locations: LocationLookup[];
  developers: DeveloperLookup[];
  amenities: AmenityLookup[];
}

export interface InMemoryPropertyRepositoryOptions {
  findUser?: (id: string) => Promise<AssignableUser | null>;
}

export function createInMemoryPropertyRepository(
  options: InMemoryPropertyRepositoryOptions = {},
): InMemoryPropertyRepository {
  const propertyTypes: PropertyTypeLookup[] = [
    {
      id: PROPERTY_FIXTURES.propertyTypes.openPlots,
      name: 'Open Plots',
      slug: 'open-plots',
      category: 'OPEN_PLOTS',
      isActive: true,
    },
    {
      id: PROPERTY_FIXTURES.propertyTypes.apartments,
      name: 'Apartments',
      slug: 'apartments',
      category: 'APARTMENTS',
      isActive: true,
    },
  ];

  const locations: LocationLookup[] = [
    {
      id: PROPERTY_FIXTURES.locations.india,
      parentId: null,
      name: 'India',
      slug: 'india',
      isActive: true,
      deletedAt: null,
    },
    {
      id: PROPERTY_FIXTURES.locations.telangana,
      parentId: PROPERTY_FIXTURES.locations.india,
      name: 'Telangana',
      slug: 'telangana',
      isActive: true,
      deletedAt: null,
    },
    {
      id: PROPERTY_FIXTURES.locations.hyderabad,
      parentId: PROPERTY_FIXTURES.locations.telangana,
      name: 'Hyderabad',
      slug: 'hyderabad',
      isActive: true,
      deletedAt: null,
    },
    {
      id: PROPERTY_FIXTURES.locations.shadnagar,
      parentId: PROPERTY_FIXTURES.locations.hyderabad,
      name: 'Shadnagar',
      slug: 'shadnagar',
      isActive: true,
      deletedAt: null,
    },
    {
      id: PROPERTY_FIXTURES.locations.kadthal,
      parentId: PROPERTY_FIXTURES.locations.shadnagar,
      name: 'Kadthal',
      slug: 'kadthal',
      isActive: true,
      deletedAt: null,
    },
  ];

  const developers: DeveloperLookup[] = [
    {
      id: PROPERTY_FIXTURES.developer,
      name: 'Sunrise Developers',
      slug: 'sunrise-developers',
      isActive: true,
      deletedAt: null,
    },
  ];

  const amenities: AmenityLookup[] = [
    {
      id: PROPERTY_FIXTURES.amenities.gatedCommunity,
      name: 'Gated Community',
      slug: 'gated-community',
      icon: 'shield-check',
      category: 'Security',
      isActive: true,
    },
    {
      id: PROPERTY_FIXTURES.amenities.waterSupply,
      name: 'Water Supply',
      slug: 'water-supply',
      icon: 'droplets',
      category: 'Infrastructure',
      isActive: true,
    },
  ];

  const properties: PropertyRecord[] = [];
  const auditLogs: AuditLogEntry[] = [];

  const clone = <T>(value: T): T => structuredClone(value);

  const findActive = (id: string): PropertyRecord | undefined =>
    properties.find((property) => property.id === id && property.deletedAt === null);

  const resolvePropertyType = (id: string): PropertyTypeLookup => {
    const type = propertyTypes.find((item) => item.id === id && item.isActive);

    if (!type) {
      throw new AppError(400, 'INVALID_PROPERTY_TYPE', 'The selected property type does not exist.');
    }

    return type;
  };

  const resolveLocation = (id: string): LocationLookup => {
    const location = locations.find(
      (item) => item.id === id && item.isActive && item.deletedAt === null,
    );

    if (!location) {
      throw new AppError(400, 'INVALID_LOCATION', 'The selected location does not exist or is not active.');
    }

    return location;
  };

  const resolveDeveloper = (id: string): DeveloperLookup => {
    const developer = developers.find((item) => item.id === id && item.deletedAt === null);

    if (!developer) {
      throw new AppError(400, 'INVALID_DEVELOPER', 'The selected developer does not exist.');
    }

    return developer;
  };

  const resolveAmenities = (ids: string[]): AmenityLookup[] => {
    const resolved = ids.map((id) =>
      amenities.find((item) => item.id === id && item.isActive),
    );

    if (resolved.some((item) => item === undefined)) {
      throw new AppError(400, 'INVALID_AMENITY', 'One or more selected amenities do not exist.');
    }

    return resolved as AmenityLookup[];
  };

  const toUserRef = async (userId: string | null): Promise<{ id: string; name: string } | null> => {
    if (!userId) {
      return null;
    }

    const user = await options.findUser?.(userId);
    return user ? { id: user.id, name: user.name } : null;
  };

  return {
    properties,
    auditLogs,
    propertyTypes,
    locations,
    developers,
    amenities,

    async createProperty(input: CreatePropertyData) {
      const type = resolvePropertyType(input.propertyTypeId);
      const location = resolveLocation(input.locationId);

      if (input.developerId) {
        resolveDeveloper(input.developerId);
      }

      const amenityRecords = input.amenityIds.length > 0 ? resolveAmenities(input.amenityIds) : [];
      const now = new Date();

      const record: PropertyRecord = {
        id: randomUUID(),
        title: input.title,
        slug: input.slug,
        description: input.description,
        propertyTypeId: type.id,
        category: type.category,
        listingType: input.listingType,
        price: input.price,
        pricePerSqYard: input.pricePerSqYard,
        area: input.area,
        areaUnit: input.areaUnit,
        locationId: location.id,
        address: input.address,
        latitude: input.latitude,
        longitude: input.longitude,
        facing: input.facing,
        approvalType: input.approvalType,
        reraNumber: input.reraNumber,
        developerId: input.developerId,
        videoUrl: input.videoUrl,
        isFeatured: input.isFeatured,
        seoTitle: input.seoTitle,
        seoDescription: input.seoDescription,
        status: 'DRAFT',
        rejectionReason: null,
        submittedAt: null,
        approvedAt: null,
        rejectedAt: null,
        publishedAt: null,
        soldOrRentedAt: null,
        createdById: input.createdById,
        assignedAgentId: null,
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
        propertyType: { id: type.id, name: type.name, slug: type.slug },
        location: { id: location.id, name: location.name, slug: location.slug },
        developer: input.developerId
          ? {
              id: resolveDeveloper(input.developerId).id,
              name: resolveDeveloper(input.developerId).name,
              slug: resolveDeveloper(input.developerId).slug,
            }
          : null,
        createdBy: await toUserRef(input.createdById),
        assignedAgent: null,
        images: [],
        specifications: input.specifications.map((spec) => ({
          id: randomUUID(),
          name: spec.name,
          value: spec.value,
          sortOrder: spec.sortOrder,
        })),
        amenities: amenityRecords.map((amenity) => ({
          id: amenity.id,
          name: amenity.name,
          slug: amenity.slug,
          icon: amenity.icon,
        })),
      };

      properties.push(record);
      return clone(record);
    },

    async findPropertyById(id: string) {
      const property = findActive(id);
      return property ? clone(property) : null;
    },

    async findPropertyBySlug(slug: string) {
      const property = properties.find(
        (item) => item.slug === slug && item.deletedAt === null,
      );
      return property ? clone(property) : null;
    },

    async slugExists(slug: string) {
      return properties.some((property) => property.slug === slug);
    },

    async listProperties(filters: PropertyListFilters) {
      const searchTerms = filters.q
        ? filters.q.toLowerCase().trim().split(/\s+/).filter(Boolean)
        : [];

      const filtered = properties.filter((property) => {
        if (property.deletedAt !== null) return false;
        if (filters.status && property.status !== filters.status) return false;
        if (filters.category && property.category !== filters.category) return false;
        if (filters.listingType && property.listingType !== filters.listingType) return false;
        if (filters.propertyTypeId && property.propertyTypeId !== filters.propertyTypeId) return false;

        if (filters.locationIds && filters.locationIds.length > 0) {
          if (!filters.locationIds.includes(property.locationId)) return false;
        } else if (filters.locationId && property.locationId !== filters.locationId) {
          return false;
        }

        if (filters.developerId && property.developerId !== filters.developerId) return false;

        if (filters.amenityIds && filters.amenityIds.length > 0) {
          const hasAll = filters.amenityIds.every((id) =>
            property.amenities.some((amenity) => amenity.id === id),
          );
          if (!hasAll) return false;
        }

        if (filters.facing && property.facing !== filters.facing) return false;
        if (filters.approvalType && property.approvalType !== filters.approvalType) return false;
        if (filters.featured !== undefined && property.isFeatured !== filters.featured) return false;
        if (filters.minPrice !== undefined && property.price < filters.minPrice) return false;
        if (filters.maxPrice !== undefined && property.price > filters.maxPrice) return false;
        if (filters.minArea !== undefined && property.area < filters.minArea) return false;
        if (filters.maxArea !== undefined && property.area > filters.maxArea) return false;

        if (searchTerms.length > 0) {
          const haystack = `${property.title} ${property.address} ${property.description} ${property.location.name} ${property.developer?.name ?? ''} ${property.propertyType.name}`.toLowerCase();
          if (!searchTerms.every((term) => haystack.includes(term))) return false;
        }

        return true;
      });

      const indexed = filtered.map((property, index) => ({ property, index }));

      indexed.sort((left, right) => {
        switch (filters.sort) {
          case 'oldest':
            return left.property.createdAt.getTime() - right.property.createdAt.getTime() || left.index - right.index;
          case 'price_asc':
            return left.property.price - right.property.price || right.index - left.index;
          case 'price_desc':
            return right.property.price - left.property.price || right.index - left.index;
          case 'area_asc':
            return left.property.area - right.property.area || right.index - left.index;
          case 'area_desc':
            return right.property.area - left.property.area || right.index - left.index;
          case 'price_per_sq_yard_asc':
            return (
              (left.property.pricePerSqYard ?? 0) - (right.property.pricePerSqYard ?? 0) ||
              right.index - left.index
            );
          case 'price_per_sq_yard_desc':
            return (
              (right.property.pricePerSqYard ?? 0) - (left.property.pricePerSqYard ?? 0) ||
              right.index - left.index
            );
          default:
            return (
              right.property.createdAt.getTime() - left.property.createdAt.getTime() ||
              right.index - left.index
            );
        }
      });

      const total = indexed.length;
      const start = (filters.page - 1) * filters.limit;

      return {
        items: indexed
          .slice(start, start + filters.limit)
          .map((item) => clone(item.property)),
        total,
        page: filters.page,
        limit: filters.limit,
      };
    },

    async updateProperty(id: string, data: PropertyUpdateData) {
      const property = findActive(id);

      if (!property) {
        throw new AppError(404, 'PROPERTY_NOT_FOUND', 'Property was not found.');
      }

      const {
        propertyTypeId,
        locationId,
        developerId,
        amenityIds,
        specifications,
        assignedAgentId,
        ...scalars
      } = data;

      if (propertyTypeId !== undefined) {
        const type = resolvePropertyType(propertyTypeId);
        property.propertyTypeId = type.id;
        property.category = type.category;
        property.propertyType = { id: type.id, name: type.name, slug: type.slug };
      }

      if (locationId !== undefined) {
        const location = resolveLocation(locationId);
        property.locationId = location.id;
        property.location = { id: location.id, name: location.name, slug: location.slug };
      }

      if (developerId !== undefined) {
        if (developerId === null) {
          property.developerId = null;
          property.developer = null;
        } else {
          const developer = resolveDeveloper(developerId);
          property.developerId = developer.id;
          property.developer = {
            id: developer.id,
            name: developer.name,
            slug: developer.slug,
          };
        }
      }

      if (amenityIds !== undefined) {
        const resolved = amenityIds.length > 0 ? resolveAmenities(amenityIds) : [];
        property.amenities = resolved.map((amenity) => ({
          id: amenity.id,
          name: amenity.name,
          slug: amenity.slug,
          icon: amenity.icon,
        }));
      }

      if (specifications !== undefined) {
        property.specifications = specifications.map((spec) => ({
          id: randomUUID(),
          name: spec.name,
          value: spec.value,
          sortOrder: spec.sortOrder,
        }));
      }

      if (assignedAgentId !== undefined) {
        property.assignedAgentId = assignedAgentId;
        property.assignedAgent = await toUserRef(assignedAgentId);
      }

      Object.assign(property, scalars, { updatedAt: new Date() });

      return clone(property);
    },

    async softDeleteProperty(id: string, deletedAt: Date) {
      const property = findActive(id);

      if (property) {
        property.deletedAt = deletedAt;
        property.updatedAt = deletedAt;
      }
    },

    async findUserForAssignment(userId: string) {
      return (await options.findUser?.(userId)) ?? null;
    },

    async findPropertyTypeBySlug(slug) {
      return propertyTypes.find((type) => type.slug === slug && type.isActive) ?? null;
    },

    async findLocationIdsBySlug(slug) {
      const root = locations.find(
        (location) => location.slug === slug && location.isActive && location.deletedAt === null,
      );

      if (!root) return null;

      const ids = [root.id];
      const queue = [root.id];

      while (queue.length > 0) {
        const current = queue.shift()!;

        for (const location of locations) {
          if (
            location.parentId === current &&
            location.isActive &&
            location.deletedAt === null &&
            !ids.includes(location.id)
          ) {
            ids.push(location.id);
            queue.push(location.id);
          }
        }
      }

      return ids;
    },

    async findDeveloperIdBySlug(slug) {
      const developer = developers.find(
        (item) => item.slug === slug && item.isActive && item.deletedAt === null,
      );
      return developer?.id ?? null;
    },

    async findAmenityIdsBySlugs(slugs) {
      const unique = [...new Set(slugs)];
      const ids: string[] = [];

      for (const slug of unique) {
        const amenity = amenities.find((item) => item.slug === slug && item.isActive);
        if (!amenity) return null;
        ids.push(amenity.id);
      }

      return ids;
    },

    async listPropertyTypes() {
      return clone(propertyTypes.filter((type) => type.isActive));
    },

    async listAmenities() {
      return clone(amenities.filter((amenity) => amenity.isActive));
    },

    async getPublishedRanges() {
      const published = properties.filter(
        (property) => property.deletedAt === null && property.status === 'PUBLISHED',
      );

      if (published.length === 0) return null;

      const prices = published.map((property) => property.price);
      const areas = published.map((property) => property.area);

      return {
        minPrice: Math.min(...prices),
        maxPrice: Math.max(...prices),
        minArea: Math.min(...areas),
        maxArea: Math.max(...areas),
      };
    },

    async recordAuditLog(entry: AuditLogEntry) {
      auditLogs.push(structuredClone(entry));
    },
  };
}
