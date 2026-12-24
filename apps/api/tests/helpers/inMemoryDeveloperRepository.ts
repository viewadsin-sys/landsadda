import { randomUUID } from 'node:crypto';
import type { AuditLogEntry } from '../../src/modules/auth/auth.types';
import type {
  CreateDeveloperData,
  DeveloperListFilters,
  DeveloperRecord,
  DeveloperRepository,
  DeveloperUpdateData,
} from '../../src/modules/developers/developers.types';
import type { PropertyRecord } from '../../src/modules/properties/properties.types';
import { AppError } from '../../src/utils/app-error';

export const DEVELOPER_FIXTURES = {
  sunrise: '33333333-3333-4333-8333-333333333331',
  greenValley: '33333333-3333-4333-8333-333333333332',
} as const;

export interface InMemoryDeveloperRepository extends DeveloperRepository {
  developers: DeveloperRecord[];
  auditLogs: AuditLogEntry[];
}

export interface InMemoryDeveloperRepositoryOptions {
  /** Live property list used for property counts. */
  propertyRepository?: { properties: Array<Pick<PropertyRecord, 'developerId' | 'status' | 'deletedAt'>> };
  now?: () => Date;
}

const CREATED_AT = new Date('2026-05-01T00:00:00.000Z');

export function createInMemoryDeveloperRepository(
  options: InMemoryDeveloperRepositoryOptions = {},
): InMemoryDeveloperRepository {
  const developers: DeveloperRecord[] = [
    {
      id: DEVELOPER_FIXTURES.sunrise,
      name: 'Sunrise Developers',
      slug: 'sunrise-developers',
      description: 'A Hyderabad developer of approved plotted layouts.',
      logoUrl: 'https://cdn.example.com/sunrise-logo.png',
      coverImageUrl: null,
      websiteUrl: 'https://sunrise.example.com',
      email: 'hello@sunrise.example.com',
      phone: '+919876543210',
      foundedYear: 2005,
      headquarters: 'Hyderabad, Telangana',
      isFeatured: true,
      isActive: true,
      seoTitle: 'Sunrise Developers Projects | LANDSADDA',
      seoDescription: 'Explore Sunrise Developers projects in Hyderabad.',
      deletedAt: null,
      createdAt: CREATED_AT,
      updatedAt: CREATED_AT,
    },
    {
      id: DEVELOPER_FIXTURES.greenValley,
      name: 'Green Valley Estates',
      slug: 'green-valley-estates',
      description: 'Villa and apartment projects near Hyderabad.',
      logoUrl: null,
      coverImageUrl: null,
      websiteUrl: null,
      email: null,
      phone: null,
      foundedYear: 2012,
      headquarters: 'Shadnagar, Telangana',
      isFeatured: false,
      isActive: true,
      seoTitle: null,
      seoDescription: null,
      deletedAt: null,
      createdAt: CREATED_AT,
      updatedAt: CREATED_AT,
    },
  ];

  const auditLogs: AuditLogEntry[] = [];
  const now = options.now ?? ((): Date => new Date());
  const clone = <T>(value: T): T => structuredClone(value);
  const propertyRows = options.propertyRepository?.properties ?? [];

  const findNonDeleted = (id: string): DeveloperRecord | undefined =>
    developers.find((developer) => developer.id === id && developer.deletedAt === null);

  return {
    developers,
    auditLogs,

    async listDevelopers(filters: DeveloperListFilters) {
      const needle = filters.q?.toLowerCase();
      const filtered = developers
        .filter((developer) => developer.deletedAt === null && developer.isActive)
        .filter((developer) =>
          filters.featured !== undefined ? developer.isFeatured === filters.featured : true,
        )
        .filter((developer) =>
          needle
            ? developer.name.toLowerCase().includes(needle) ||
              developer.slug.toLowerCase().includes(needle)
            : true,
        )
        .sort(
          (left, right) =>
            Number(right.isFeatured) - Number(left.isFeatured) ||
            left.name.localeCompare(right.name),
        );

      const start = (filters.page - 1) * filters.limit;

      return {
        items: filtered.slice(start, start + filters.limit).map(clone),
        total: filtered.length,
        page: filters.page,
        limit: filters.limit,
      };
    },

    async findDeveloperById(id) {
      const developer = findNonDeleted(id);
      return developer ? clone(developer) : null;
    },

    async findDeveloperBySlug(slug) {
      const developer = developers.find(
        (item) => item.slug === slug && item.deletedAt === null && item.isActive,
      );
      return developer ? clone(developer) : null;
    },

    async slugExists(slug) {
      return developers.some((developer) => developer.slug === slug);
    },

    async createDeveloper(data: CreateDeveloperData) {
      const timestamp = now();
      const record: DeveloperRecord = {
        id: randomUUID(),
        ...data,
        deletedAt: null,
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      developers.push(record);
      return clone(record);
    },

    async updateDeveloper(id, data: DeveloperUpdateData) {
      const developer = findNonDeleted(id);

      if (!developer) {
        throw new AppError(404, 'DEVELOPER_NOT_FOUND', 'Developer was not found.');
      }

      Object.assign(developer, data, { updatedAt: now() });
      return clone(developer);
    },

    async softDeleteDeveloper(id, deletedAt) {
      const developer = findNonDeleted(id);

      if (developer) {
        developer.deletedAt = deletedAt;
        developer.isActive = false;
        developer.updatedAt = deletedAt;
      }
    },

    async countProperties(developerId) {
      return propertyRows.filter(
        (property) => property.deletedAt === null && property.developerId === developerId,
      ).length;
    },

    async countPublishedProperties(developerId) {
      return propertyRows.filter(
        (property) =>
          property.deletedAt === null &&
          property.status === 'PUBLISHED' &&
          property.developerId === developerId,
      ).length;
    },

    async recordAuditLog(entry: AuditLogEntry) {
      auditLogs.push(structuredClone(entry));
    },
  };
}
