import type { DeveloperDetail, DeveloperSummary } from '@landsadda/shared-types';
import type { CreateDeveloperInput, UpdateDeveloperInput } from '@landsadda/validation';
import { logger } from '../../config/logger';
import { AppError } from '../../utils/app-error';
import type { AuditLogEntry, AuthenticatedUser } from '../auth/auth.types';
import type {
  DeveloperRecord,
  DeveloperRepository,
  DeveloperService,
  DeveloperServiceOptions,
} from './developers.types';

const SLUG_MAX_LENGTH = 180;
const SLUG_ATTEMPTS = 50;

function slugify(name: string): string {
  const slug = name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, SLUG_MAX_LENGTH)
    .replace(/-+$/g, '');

  return slug.length > 0 ? slug : 'developer';
}

function toSummary(record: DeveloperRecord): DeveloperSummary {
  return {
    id: record.id,
    name: record.name,
    slug: record.slug,
    description: record.description,
    logoUrl: record.logoUrl,
    coverImageUrl: record.coverImageUrl,
    websiteUrl: record.websiteUrl,
    email: record.email,
    phone: record.phone,
    foundedYear: record.foundedYear,
    headquarters: record.headquarters,
    isFeatured: record.isFeatured,
    isActive: record.isActive,
    seoTitle: record.seoTitle,
    seoDescription: record.seoDescription,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

export function createDeveloperService(options: DeveloperServiceOptions): DeveloperService {
  const { repository } = options;
  const now = options.now ?? ((): Date => new Date());

  const recordAudit = async (entry: AuditLogEntry): Promise<void> => {
    try {
      await repository.recordAuditLog(entry);
    } catch (error) {
      logger.warn({ err: error }, 'Failed to write developer audit log entry');
    }
  };

  const audit = (
    user: AuthenticatedUser,
    action: string,
    developerId: string,
    newValues?: Record<string, unknown>,
  ): Promise<void> =>
    recordAudit({
      userId: user.id,
      action,
      entityType: 'developer',
      entityId: developerId,
      newValues: newValues ?? null,
    });

  const requireDeveloper = async (id: string): Promise<DeveloperRecord> => {
    const developer = await repository.findDeveloperById(id);

    if (!developer) {
      throw new AppError(404, 'DEVELOPER_NOT_FOUND', 'Developer was not found.');
    }

    return developer;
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
      'Could not generate a unique slug for this developer. Change the name and try again.',
    );
  };

  const assertExplicitSlugAvailable = async (slug: string): Promise<void> => {
    if (await repository.slugExists(slug)) {
      throw new AppError(409, 'SLUG_CONFLICT', 'This developer slug is already in use.');
    }
  };

  const toDetail = async (record: DeveloperRecord): Promise<DeveloperDetail> => ({
    ...toSummary(record),
    publishedPropertyCount: await repository.countPublishedProperties(record.id),
  });

  return {
    async listPublic(query) {
      const result = await repository.listDevelopers({
        q: query.q,
        featured: query.featured,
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

    async getPublicBySlug(slug) {
      const developer = await repository.findDeveloperBySlug(slug);

      if (!developer) {
        throw new AppError(404, 'DEVELOPER_NOT_FOUND', 'Developer was not found.');
      }

      return toDetail(developer);
    },

    async getManagedById(id) {
      return toDetail(await requireDeveloper(id));
    },

    async createDeveloper(user, input: CreateDeveloperInput) {
      let slug: string;

      if (input.slug !== undefined) {
        await assertExplicitSlugAvailable(input.slug);
        slug = input.slug;
      } else {
        slug = await uniqueSlug(input.name);
      }

      const record = await repository.createDeveloper({
        name: input.name,
        slug,
        description: input.description ?? null,
        logoUrl: input.logoUrl ?? null,
        coverImageUrl: input.coverImageUrl ?? null,
        websiteUrl: input.websiteUrl ?? null,
        email: input.email ?? null,
        phone: input.phone ?? null,
        foundedYear: input.foundedYear ?? null,
        headquarters: input.headquarters ?? null,
        isFeatured: input.isFeatured ?? false,
        isActive: input.isActive ?? true,
        seoTitle: input.seoTitle ?? null,
        seoDescription: input.seoDescription ?? null,
      });

      await audit(user, 'developer.created', record.id, {
        name: record.name,
        slug: record.slug,
      });

      return toDetail(record);
    },

    async updateDeveloper(user, id, input: UpdateDeveloperInput) {
      const existing = await requireDeveloper(id);
      const data: Parameters<DeveloperRepository['updateDeveloper']>[1] = {};

      if (input.name !== undefined) data.name = input.name;
      if (input.slug !== undefined && input.slug !== existing.slug) {
        await assertExplicitSlugAvailable(input.slug);
        data.slug = input.slug;
      }
      if (input.description !== undefined) data.description = input.description;
      if (input.logoUrl !== undefined) data.logoUrl = input.logoUrl;
      if (input.coverImageUrl !== undefined) data.coverImageUrl = input.coverImageUrl;
      if (input.websiteUrl !== undefined) data.websiteUrl = input.websiteUrl;
      if (input.email !== undefined) data.email = input.email;
      if (input.phone !== undefined) data.phone = input.phone;
      if (input.foundedYear !== undefined) data.foundedYear = input.foundedYear;
      if (input.headquarters !== undefined) data.headquarters = input.headquarters;
      if (input.isFeatured !== undefined) data.isFeatured = input.isFeatured;
      if (input.isActive !== undefined) data.isActive = input.isActive;
      if (input.seoTitle !== undefined) data.seoTitle = input.seoTitle;
      if (input.seoDescription !== undefined) data.seoDescription = input.seoDescription;

      const updated = await repository.updateDeveloper(existing.id, data);
      await audit(user, 'developer.updated', updated.id, { fields: Object.keys(data) });

      return toDetail(updated);
    },

    async deleteDeveloper(user, id) {
      const existing = await requireDeveloper(id);
      const propertyCount = await repository.countProperties(existing.id);

      if (propertyCount > 0) {
        throw new AppError(
          409,
          'DEVELOPER_IN_USE',
          'Remove the properties of this developer before deleting it.',
        );
      }

      await repository.softDeleteDeveloper(existing.id, now());
      await audit(user, 'developer.deleted', existing.id, {
        name: existing.name,
        slug: existing.slug,
      });

      return { deleted: true };
    },
  };
}
