import type { PrismaClient } from '@prisma/client';
import { PROPERTY_INCLUDE, toPropertyRecord } from '../properties/properties.repository';
import type { RecentlyViewedRecord, ViewRepository } from './views.types';

/** Maximum recent view rows read before deduplicating by property. */
const RECENT_VIEW_SCAN_LIMIT = 200;

/** Prisma-backed property view repository. */
export function createPrismaViewRepository(prisma: PrismaClient): ViewRepository {
  return {
    async recordView(data) {
      await prisma.propertyView.create({
        data: {
          propertyId: data.propertyId,
          userId: data.userId,
          visitorId: data.visitorId,
          ipHash: data.ipHash,
          userAgent: data.userAgent,
          referrer: data.referrer,
          viewedAt: data.viewedAt,
        },
      });
    },

    async listRecentlyViewed(userId, limit) {
      const rows = await prisma.propertyView.findMany({
        where: {
          userId,
          property: { status: 'PUBLISHED', deletedAt: null },
        },
        include: { property: { include: PROPERTY_INCLUDE } },
        orderBy: { viewedAt: 'desc' },
        take: RECENT_VIEW_SCAN_LIMIT,
      });

      const seen = new Set<string>();
      const items: RecentlyViewedRecord[] = [];

      for (const row of rows) {
        if (seen.has(row.propertyId)) continue;

        seen.add(row.propertyId);
        items.push({ viewedAt: row.viewedAt, property: toPropertyRecord(row.property) });

        if (items.length >= limit) break;
      }

      return items;
    },
  };
}
