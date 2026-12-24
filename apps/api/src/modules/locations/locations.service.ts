import type {
  LocationBreadcrumb,
  LocationChildSummary,
  LocationDetail,
  LocationSummary,
  LocationTreeNode,
  LocationTypeValue,
} from '@landsadda/shared-types';
import type { CreateLocationInput, UpdateLocationInput } from '@landsadda/validation';
import { logger } from '../../config/logger';
import { AppError } from '../../utils/app-error';
import type { AuditLogEntry, AuthenticatedUser } from '../auth/auth.types';
import type {
  LocationRecord,
  LocationRepository,
  LocationService,
  LocationServiceOptions,
} from './locations.types';

const SLUG_MAX_LENGTH = 160;
const SLUG_ATTEMPTS = 50;

/** Higher rank means a more specific place. A parent must rank lower than its child. */
const TYPE_RANK: Record<LocationTypeValue, number> = {
  COUNTRY: 1,
  STATE: 2,
  DISTRICT: 3,
  CITY: 4,
  MANDAL: 5,
  LOCALITY: 6,
  VILLAGE: 7,
  NEIGHBORHOOD: 7,
};

function slugify(name: string): string {
  const slug = name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, SLUG_MAX_LENGTH)
    .replace(/-+$/g, '');

  return slug.length > 0 ? slug : 'location';
}

function toSummary(record: LocationRecord): LocationSummary {
  return {
    id: record.id,
    parentId: record.parentId,
    name: record.name,
    slug: record.slug,
    type: record.type,
    description: record.description,
    featuredImageUrl: record.featuredImageUrl,
    latitude: record.latitude,
    longitude: record.longitude,
    isFeatured: record.isFeatured,
    isActive: record.isActive,
    seoTitle: record.seoTitle,
    seoDescription: record.seoDescription,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

function toChildSummary(record: LocationRecord): LocationChildSummary {
  return {
    id: record.id,
    name: record.name,
    slug: record.slug,
    type: record.type,
    isFeatured: record.isFeatured,
    isActive: record.isActive,
  };
}

function byName(left: LocationRecord, right: LocationRecord): number {
  return left.name.localeCompare(right.name);
}

function buildBreadcrumbs(
  record: LocationRecord,
  byId: Map<string, LocationRecord>,
): LocationBreadcrumb[] {
  const trail: LocationBreadcrumb[] = [];
  const seen = new Set<string>();
  let current: LocationRecord | undefined = record;

  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    trail.push({
      id: current.id,
      name: current.name,
      slug: current.slug,
      type: current.type,
    });
    current = current.parentId ? byId.get(current.parentId) : undefined;
  }

  return trail.reverse();
}

/** Collects the ids of a location and its active descendant locations. */
function activeSubtreeIds(
  rootId: string,
  all: LocationRecord[],
  includeRootWhenInactive: boolean,
): string[] {
  const byId = new Map(all.map((location) => [location.id, location]));
  const root = byId.get(rootId);
  const ids: string[] = [];
  const queue: string[] = [];

  if (root && (root.isActive || includeRootWhenInactive)) {
    ids.push(root.id);
    queue.push(root.id);
  }

  const childrenByParent = new Map<string, LocationRecord[]>();

  for (const location of all) {
    if (!location.parentId || !location.isActive) continue;
    const list = childrenByParent.get(location.parentId) ?? [];
    list.push(location);
    childrenByParent.set(location.parentId, list);
  }

  while (queue.length > 0) {
    const id = queue.shift()!;

    for (const child of childrenByParent.get(id) ?? []) {
      if (ids.includes(child.id)) continue;
      ids.push(child.id);
      queue.push(child.id);
    }
  }

  return ids;
}

export function createLocationService(options: LocationServiceOptions): LocationService {
  const { repository } = options;
  const now = options.now ?? ((): Date => new Date());

  const recordAudit = async (entry: AuditLogEntry): Promise<void> => {
    try {
      await repository.recordAuditLog(entry);
    } catch (error) {
      logger.warn({ err: error }, 'Failed to write location audit log entry');
    }
  };

  const audit = (
    user: AuthenticatedUser,
    action: string,
    locationId: string,
    newValues?: Record<string, unknown>,
  ): Promise<void> =>
    recordAudit({
      userId: user.id,
      action,
      entityType: 'location',
      entityId: locationId,
      newValues: newValues ?? null,
    });

  const requireLocation = async (id: string): Promise<LocationRecord> => {
    const location = await repository.findLocationById(id);

    if (!location) {
      throw new AppError(404, 'LOCATION_NOT_FOUND', 'Location was not found.');
    }

    return location;
  };

  const uniqueSlug = async (name: string): Promise<string> => {
    const base = slugify(name);

    for (let attempt = 1; attempt <= SLUG_ATTEMPTS; attempt += 1) {
      const candidate = attempt === 1 ? base : `${base}-${attempt}`;

      if (!(await repository.slugExists(candidate))) {
        return candidate;
      }
    }

    throw new AppError(
      409,
      'SLUG_CONFLICT',
      'Could not generate a unique slug for this location. Change the name and try again.',
    );
  };

  const assertExplicitSlugAvailable = async (slug: string): Promise<void> => {
    if (await repository.slugExists(slug)) {
      throw new AppError(409, 'SLUG_CONFLICT', 'This location slug is already in use.');
    }
  };

  /**
   * Checks the parent rules: a country is a root, every other type needs a
   * parent of a higher level, and a location cannot move under its own child.
   */
  const validateHierarchy = (
    type: LocationTypeValue,
    parentId: string | null,
    all: LocationRecord[],
    selfId?: string,
  ): void => {
    if (type === 'COUNTRY') {
      if (parentId !== null) {
        throw new AppError(400, 'INVALID_LOCATION_PARENT', 'A country must be a top-level location.');
      }
      return;
    }

    if (!parentId) {
      throw new AppError(
        400,
        'INVALID_LOCATION_PARENT',
        'Select a parent location for this location type.',
      );
    }

    const parent = all.find((location) => location.id === parentId);

    if (!parent) {
      throw new AppError(400, 'INVALID_LOCATION_PARENT', 'The selected parent location does not exist.');
    }

    if (TYPE_RANK[parent.type] >= TYPE_RANK[type]) {
      throw new AppError(
        400,
        'INVALID_LOCATION_PARENT',
        'The selected parent location type must be higher than this location type.',
      );
    }

    if (selfId) {
      let cursor: LocationRecord | undefined = parent;
      const seen = new Set<string>();

      while (cursor) {
        if (cursor.id === selfId) {
          throw new AppError(
            400,
            'INVALID_LOCATION_PARENT',
            'A location cannot be moved under itself or one of its children.',
          );
        }

        if (seen.has(cursor.id)) break;
        seen.add(cursor.id);

        const parentOfCursor: string | null = cursor.parentId;
        cursor = parentOfCursor ? all.find((location) => location.id === parentOfCursor) : undefined;
      }
    }
  };

  const buildDetail = async (
    record: LocationRecord,
    all: LocationRecord[],
    includeInactiveChildren: boolean,
  ): Promise<LocationDetail> => {
    const byId = new Map(all.map((location) => [location.id, location]));
    const breadcrumbs = buildBreadcrumbs(record, byId);
    const children = all
      .filter(
        (location) =>
          location.parentId === record.id && (includeInactiveChildren || location.isActive),
      )
      .sort(byName)
      .map(toChildSummary);
    const subtreeIds = activeSubtreeIds(record.id, all, true);
    const publishedPropertyCount = await repository.countPublishedProperties(subtreeIds);

    return {
      ...toSummary(record),
      breadcrumbs,
      children,
      publishedPropertyCount,
    };
  };

  return {
    async listPublic(query) {
      let parentId = query.parentId;

      if (query.parent) {
        const all = await repository.listAllNonDeleted();
        const parent = all.find(
          (location) => location.slug === query.parent && location.isActive,
        );

        if (!parent) {
          return { items: [], total: 0, page: query.page, limit: query.limit };
        }

        parentId = parent.id;
      }

      const result = await repository.listLocations({
        type: query.type,
        parentId,
        featured: query.featured,
        q: query.q,
        page: query.page,
        limit: query.limit,
      });

      return {
        items: result.items.map(toSummary),
        total: result.total,
        page: result.page,
        limit: result.limit,
      };
    },

    async listFeatured(limit) {
      const result = await repository.listLocations({
        featured: true,
        page: 1,
        limit,
      });

      return result.items.map(toSummary);
    },

    async getTree() {
      const all = (await repository.listAllNonDeleted()).filter((location) => location.isActive);
      const activeIds = new Set(all.map((location) => location.id));
      const childrenByParent = new Map<string, LocationRecord[]>();

      for (const location of all.sort(byName)) {
        if (!location.parentId || !activeIds.has(location.parentId)) continue;
        const list = childrenByParent.get(location.parentId) ?? [];
        list.push(location);
        childrenByParent.set(location.parentId, list);
      }

      const buildNode = (location: LocationRecord): LocationTreeNode => ({
        id: location.id,
        name: location.name,
        slug: location.slug,
        type: location.type,
        isFeatured: location.isFeatured,
        children: (childrenByParent.get(location.id) ?? []).map(buildNode),
      });

      return all
        .filter((location) => !location.parentId || !activeIds.has(location.parentId))
        .map(buildNode);
    },

    async getPublicBySlug(slug) {
      const all = await repository.listAllNonDeleted();
      const location = all.find((item) => item.slug === slug && item.isActive);

      if (!location) {
        throw new AppError(404, 'LOCATION_NOT_FOUND', 'Location was not found.');
      }

      return buildDetail(location, all, false);
    },

    async getManagedById(id) {
      const location = await requireLocation(id);
      const all = await repository.listAllNonDeleted();
      return buildDetail(location, all, true);
    },

    async createLocation(user, input: CreateLocationInput) {
      const all = await repository.listAllNonDeleted();
      const parentId = input.parentId ?? null;
      validateHierarchy(input.type, parentId, all);

      const slug =
        input.slug !== undefined
          ? (await assertExplicitSlugAvailable(input.slug), input.slug)
          : await uniqueSlug(input.name);

      const record = await repository.createLocation({
        parentId,
        name: input.name,
        slug,
        type: input.type,
        description: input.description ?? null,
        featuredImageUrl: input.featuredImageUrl ?? null,
        latitude: input.latitude ?? null,
        longitude: input.longitude ?? null,
        isFeatured: input.isFeatured ?? false,
        isActive: input.isActive ?? true,
        seoTitle: input.seoTitle ?? null,
        seoDescription: input.seoDescription ?? null,
      });

      await audit(user, 'location.created', record.id, {
        name: record.name,
        slug: record.slug,
        type: record.type,
        parentId: record.parentId,
      });

      const refreshed = await repository.listAllNonDeleted();
      return buildDetail(record, refreshed, true);
    },

    async updateLocation(user, id, input: UpdateLocationInput) {
      const existing = await requireLocation(id);
      const all = await repository.listAllNonDeleted();
      const nextType = input.type ?? existing.type;
      const nextParentId = input.parentId !== undefined ? input.parentId : existing.parentId;

      validateHierarchy(nextType, nextParentId, all, existing.id);

      if (nextType !== existing.type) {
        const children = all.filter((location) => location.parentId === existing.id);
        const invalidChild = children.find((child) => TYPE_RANK[nextType] >= TYPE_RANK[child.type]);

        if (invalidChild) {
          throw new AppError(
            400,
            'INVALID_LOCATION_PARENT',
            'The new location type does not fit the child locations.',
          );
        }
      }

      const data: Parameters<LocationRepository['updateLocation']>[1] = {};

      if (input.name !== undefined) data.name = input.name;
      if (input.slug !== undefined && input.slug !== existing.slug) {
        await assertExplicitSlugAvailable(input.slug);
        data.slug = input.slug;
      }
      if (input.type !== undefined) data.type = input.type;
      if (input.parentId !== undefined) data.parentId = input.parentId;
      if (input.description !== undefined) data.description = input.description;
      if (input.featuredImageUrl !== undefined) data.featuredImageUrl = input.featuredImageUrl;
      if (input.latitude !== undefined) data.latitude = input.latitude;
      if (input.longitude !== undefined) data.longitude = input.longitude;
      if (input.isFeatured !== undefined) data.isFeatured = input.isFeatured;
      if (input.isActive !== undefined) data.isActive = input.isActive;
      if (input.seoTitle !== undefined) data.seoTitle = input.seoTitle;
      if (input.seoDescription !== undefined) data.seoDescription = input.seoDescription;

      const updated = await repository.updateLocation(existing.id, data);
      await audit(user, 'location.updated', updated.id, { fields: Object.keys(data) });

      const refreshed = await repository.listAllNonDeleted();
      return buildDetail(updated, refreshed, true);
    },

    async deleteLocation(user, id) {
      const existing = await requireLocation(id);
      const all = await repository.listAllNonDeleted();
      const hasChildren = all.some((location) => location.parentId === existing.id);

      if (hasChildren) {
        throw new AppError(
          409,
          'LOCATION_HAS_CHILDREN',
          'Move or delete the child locations before deleting this location.',
        );
      }

      const propertyCount = await repository.countProperties([existing.id]);

      if (propertyCount > 0) {
        throw new AppError(
          409,
          'LOCATION_IN_USE',
          'Move or delete the properties in this location before deleting it.',
        );
      }

      await repository.softDeleteLocation(existing.id, now());
      await audit(user, 'location.deleted', existing.id, {
        name: existing.name,
        slug: existing.slug,
      });

      return { deleted: true };
    },
  };
}
