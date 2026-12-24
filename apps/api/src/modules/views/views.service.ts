import { createHash } from 'node:crypto';
import { AppError } from '../../utils/app-error';
import { toPropertySummary } from '../properties/properties.service';
import type { ViewService, ViewServiceOptions } from './views.types';

function hashIp(ip: string): string {
  return createHash('sha256').update(`property-view:${ip}`).digest('hex');
}

export function createViewService(options: ViewServiceOptions): ViewService {
  const { repository, propertyRepository } = options;
  const now = options.now ?? ((): Date => new Date());

  return {
    async recordView(propertyId, input, context, user) {
      const property = await propertyRepository.findPropertyById(propertyId);

      if (!property || property.status !== 'PUBLISHED') {
        throw new AppError(404, 'PROPERTY_NOT_FOUND', 'Property was not found.');
      }

      const viewedAt = now();

      await repository.recordView({
        propertyId: property.id,
        userId: user?.id ?? null,
        visitorId: input.visitorId ?? null,
        ipHash: context.ipAddress ? hashIp(context.ipAddress) : null,
        userAgent: context.userAgent?.slice(0, 500) ?? null,
        referrer: input.referrer ?? null,
        viewedAt,
      });

      return { recorded: true, viewedAt: viewedAt.toISOString() };
    },

    async listRecentlyViewed(user, limit) {
      const items = await repository.listRecentlyViewed(user.id, limit);

      return items.map((item) => ({
        viewedAt: item.viewedAt.toISOString(),
        property: toPropertySummary(item.property),
      }));
    },
  };
}
