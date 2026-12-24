import { randomUUID } from 'node:crypto';
import type { NewPropertyViewData, ViewRepository } from '../../src/modules/views/views.types';
import type { InMemoryPropertyRepository } from './inMemoryPropertyRepository';

interface StoredView extends NewPropertyViewData {
  id: string;
  seq: number;
}

export interface InMemoryViewRepository extends ViewRepository {
  views: StoredView[];
}

export function createInMemoryViewRepository(
  propertyRepository: InMemoryPropertyRepository,
): InMemoryViewRepository {
  const views: StoredView[] = [];
  let sequence = 0;

  return {
    views,

    async recordView(data) {
      sequence += 1;
      views.push({ ...data, id: randomUUID(), seq: sequence });
    },

    async listRecentlyViewed(userId, limit) {
      const rows = views
        .filter((view) => {
          if (view.userId !== userId) return false;
          const property = propertyRepository.properties.find(
            (item) => item.id === view.propertyId && item.deletedAt === null,
          );
          return property?.status === 'PUBLISHED';
        })
        .sort(
          (left, right) =>
            right.viewedAt.getTime() - left.viewedAt.getTime() || right.seq - left.seq,
        );

      const seen = new Set<string>();
      const items: Array<{ viewedAt: Date; property: InMemoryPropertyRepository['properties'][number] }> =
        [];

      for (const row of rows) {
        if (seen.has(row.propertyId)) continue;

        const property = propertyRepository.properties.find(
          (item) => item.id === row.propertyId && item.deletedAt === null,
        );

        if (!property) continue;

        seen.add(row.propertyId);
        items.push({ viewedAt: row.viewedAt, property: structuredClone(property) });

        if (items.length >= limit) break;
      }

      return items;
    },
  };
}
