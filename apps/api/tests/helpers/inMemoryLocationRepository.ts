import { randomUUID } from 'node:crypto';
import type { AuditLogEntry } from '../../src/modules/auth/auth.types';
import type {
  CreateLocationData,
  LocationListFilters,
  LocationRecord,
  LocationRepository,
  LocationUpdateData,
} from '../../src/modules/locations/locations.types';
import type { PropertyRecord } from '../../src/modules/properties/properties.types';
import { AppError } from '../../src/utils/app-error';

export const LOCATION_FIXTURES = {
  india: '22222222-2222-4222-8222-222222222226',
  telangana: '22222222-2222-4222-8222-222222222225',
  hyderabad: '22222222-2222-4222-8222-222222222221',
  shadnagar: '22222222-2222-4222-8222-222222222222',
  kadthal: '22222222-2222-4222-8222-222222222223',
  rameshwaram: '22222222-2222-4222-8222-222222222224',
  inactiveVillage: '22222222-2222-4222-8222-222222222227',
} as const;

export interface InMemoryLocationRepository extends LocationRepository {
  locations: LocationRecord[];
  auditLogs: AuditLogEntry[];
}

export interface InMemoryLocationRepositoryOptions {
  /** Live property list used for property counts. */
  propertyRepository?: { properties: Array<Pick<PropertyRecord, 'locationId' | 'status' | 'deletedAt'>> };
  now?: () => Date;
}

const CREATED_AT = new Date('2026-05-01T00:00:00.000Z');

function seedLocation(
  id: string,
  overrides: Partial<LocationRecord> &
    Pick<LocationRecord, 'parentId' | 'name' | 'slug' | 'type'>,
): LocationRecord {
  return {
    id,
    parentId: overrides.parentId,
    name: overrides.name,
    slug: overrides.slug,
    type: overrides.type,
    description: overrides.description ?? null,
    featuredImageUrl: overrides.featuredImageUrl ?? null,
    latitude: overrides.latitude ?? null,
    longitude: overrides.longitude ?? null,
    isFeatured: overrides.isFeatured ?? false,
    isActive: overrides.isActive ?? true,
    seoTitle: overrides.seoTitle ?? null,
    seoDescription: overrides.seoDescription ?? null,
    deletedAt: null,
    createdAt: CREATED_AT,
    updatedAt: CREATED_AT,
  };
}

export function createInMemoryLocationRepository(
  options: InMemoryLocationRepositoryOptions = {},
): InMemoryLocationRepository {
  const locations: LocationRecord[] = [
    seedLocation(LOCATION_FIXTURES.india, {
      parentId: null,
      name: 'India',
      slug: 'india',
      type: 'COUNTRY',
      description: 'Real estate across India.',
      latitude: 22.3511,
      longitude: 78.6677,
      seoTitle: 'Real Estate in India | LANDSADDA',
      seoDescription: 'Explore verified real estate across India.',
    }),
    seedLocation(LOCATION_FIXTURES.telangana, {
      parentId: LOCATION_FIXTURES.india,
      name: 'Telangana',
      slug: 'telangana',
      type: 'STATE',
      isFeatured: true,
      seoTitle: 'Real Estate in Telangana | LANDSADDA',
    }),
    seedLocation(LOCATION_FIXTURES.hyderabad, {
      parentId: LOCATION_FIXTURES.telangana,
      name: 'Hyderabad',
      slug: 'hyderabad',
      type: 'CITY',
      isFeatured: true,
      latitude: 17.385,
      longitude: 78.4867,
      seoTitle: 'Real Estate in Hyderabad | LANDSADDA',
      seoDescription: 'Discover plots, villas and apartments in Hyderabad.',
    }),
    seedLocation(LOCATION_FIXTURES.shadnagar, {
      parentId: LOCATION_FIXTURES.hyderabad,
      name: 'Shadnagar',
      slug: 'shadnagar',
      type: 'MANDAL',
      isFeatured: true,
      latitude: 17.07,
      longitude: 78.205,
      seoTitle: 'Open Plots and Villa Plots in Shadnagar | LANDSADDA',
      seoDescription: 'Compare approved plots in Shadnagar.',
    }),
    seedLocation(LOCATION_FIXTURES.kadthal, {
      parentId: LOCATION_FIXTURES.shadnagar,
      name: 'Kadthal',
      slug: 'kadthal',
      type: 'VILLAGE',
      isFeatured: true,
    }),
    seedLocation(LOCATION_FIXTURES.rameshwaram, {
      parentId: LOCATION_FIXTURES.shadnagar,
      name: 'Rameshwaram',
      slug: 'rameshwaram',
      type: 'VILLAGE',
    }),
    seedLocation(LOCATION_FIXTURES.inactiveVillage, {
      parentId: LOCATION_FIXTURES.shadnagar,
      name: 'Old Village',
      slug: 'old-village',
      type: 'VILLAGE',
      isActive: false,
    }),
  ];

  const auditLogs: AuditLogEntry[] = [];
  const now = options.now ?? ((): Date => new Date());
  const clone = <T>(value: T): T => structuredClone(value);

  const findNonDeleted = (id: string): LocationRecord | undefined =>
    locations.find((location) => location.id === id && location.deletedAt === null);

  const propertyRows = options.propertyRepository?.properties ?? [];

  return {
    locations,
    auditLogs,

    async listLocations(filters: LocationListFilters) {
      const needle = filters.q?.toLowerCase();
      const filtered = locations
        .filter((location) => location.deletedAt === null && location.isActive)
        .filter((location) => (filters.type ? location.type === filters.type : true))
        .filter((location) => (filters.parentId ? location.parentId === filters.parentId : true))
        .filter((location) =>
          filters.featured !== undefined ? location.isFeatured === filters.featured : true,
        )
        .filter((location) =>
          needle
            ? location.name.toLowerCase().includes(needle) ||
              location.slug.toLowerCase().includes(needle)
            : true,
        )
        .sort((left, right) => left.name.localeCompare(right.name));

      const start = (filters.page - 1) * filters.limit;

      return {
        items: filtered.slice(start, start + filters.limit).map(clone),
        total: filtered.length,
        page: filters.page,
        limit: filters.limit,
      };
    },

    async listAllNonDeleted() {
      return locations
        .filter((location) => location.deletedAt === null)
        .sort((left, right) => left.name.localeCompare(right.name))
        .map(clone);
    },

    async findLocationById(id) {
      const location = findNonDeleted(id);
      return location ? clone(location) : null;
    },

    async findLocationBySlug(slug) {
      const location = locations.find(
        (item) => item.slug === slug && item.deletedAt === null && item.isActive,
      );
      return location ? clone(location) : null;
    },

    async slugExists(slug) {
      return locations.some((location) => location.slug === slug);
    },

    async createLocation(data: CreateLocationData) {
      const timestamp = now();
      const record: LocationRecord = {
        id: randomUUID(),
        ...data,
        deletedAt: null,
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      locations.push(record);
      return clone(record);
    },

    async updateLocation(id, data: LocationUpdateData) {
      const location = findNonDeleted(id);

      if (!location) {
        throw new AppError(404, 'LOCATION_NOT_FOUND', 'Location was not found.');
      }

      Object.assign(location, data, { updatedAt: now() });
      return clone(location);
    },

    async softDeleteLocation(id, deletedAt) {
      const location = findNonDeleted(id);

      if (location) {
        location.deletedAt = deletedAt;
        location.isActive = false;
        location.updatedAt = deletedAt;
      }
    },

    async countProperties(locationIds) {
      return propertyRows.filter(
        (property) => property.deletedAt === null && locationIds.includes(property.locationId),
      ).length;
    },

    async countPublishedProperties(locationIds) {
      return propertyRows.filter(
        (property) =>
          property.deletedAt === null &&
          property.status === 'PUBLISHED' &&
          locationIds.includes(property.locationId),
      ).length;
    },

    async recordAuditLog(entry: AuditLogEntry) {
      auditLogs.push(structuredClone(entry));
    },
  };
}
