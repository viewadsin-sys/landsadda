import type { Prisma, PrismaClient, PropertyDocument, PropertyImage } from '@prisma/client';
import { AppError } from '../../utils/app-error';
import type {
  CreateDocumentData,
  CreateImageData,
  MediaRepository,
  PropertyDocumentRecord,
} from './media.types';
import type { PropertyImageRecord } from '../properties/properties.types';

function toImageRecord(image: PropertyImage): PropertyImageRecord {
  return {
    id: image.id,
    url: image.url,
    cloudinaryPublicId: image.cloudinaryPublicId,
    altText: image.altText,
    caption: image.caption,
    width: image.width,
    height: image.height,
    isPrimary: image.isPrimary,
    sortOrder: image.sortOrder,
  };
}

function toDocumentRecord(document: PropertyDocument): PropertyDocumentRecord {
  return {
    id: document.id,
    propertyId: document.propertyId,
    title: document.title,
    fileUrl: document.fileUrl,
    cloudinaryPublicId: document.cloudinaryPublicId,
    type: document.type,
    isPublic: document.isPublic,
    sortOrder: document.sortOrder,
    createdAt: document.createdAt,
    updatedAt: document.updatedAt,
  };
}

async function nextSortOrder(
  last: { sortOrder: number } | null,
): Promise<number> {
  return last ? last.sortOrder + 1 : 0;
}

export function createPrismaMediaRepository(prisma: PrismaClient): MediaRepository {
  return {
    async findImageById(propertyId, imageId) {
      const image = await prisma.propertyImage.findFirst({
        where: { id: imageId, propertyId },
      });

      return image ? toImageRecord(image) : null;
    },

    async createImage(input: CreateImageData) {
      return prisma.$transaction(async (tx) => {
        const count = await tx.propertyImage.count({ where: { propertyId: input.propertyId } });
        const isPrimary = count === 0 || input.isPrimary;

        if (isPrimary && count > 0) {
          await tx.propertyImage.updateMany({
            where: { propertyId: input.propertyId, isPrimary: true },
            data: { isPrimary: false },
          });
        }

        let sortOrder = input.sortOrder;

        if (sortOrder === undefined) {
          const last = await tx.propertyImage.findFirst({
            where: { propertyId: input.propertyId },
            orderBy: { sortOrder: 'desc' },
            select: { sortOrder: true },
          });
          sortOrder = await nextSortOrder(last);
        }

        const image = await tx.propertyImage.create({
          data: {
            propertyId: input.propertyId,
            url: input.url,
            cloudinaryPublicId: input.cloudinaryPublicId,
            altText: input.altText,
            caption: input.caption,
            width: input.width,
            height: input.height,
            isPrimary,
            sortOrder,
          },
        });

        return toImageRecord(image);
      });
    },

    async deleteImage(propertyId, imageId) {
      await prisma.$transaction(async (tx) => {
        const image = await tx.propertyImage.findFirst({
          where: { id: imageId, propertyId },
        });

        if (!image) {
          throw new AppError(404, 'IMAGE_NOT_FOUND', 'Property image was not found.');
        }

        await tx.propertyImage.delete({ where: { id: image.id } });

        if (image.isPrimary) {
          const next = await tx.propertyImage.findFirst({
            where: { propertyId },
            orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
          });

          if (next) {
            await tx.propertyImage.update({
              where: { id: next.id },
              data: { isPrimary: true },
            });
          }
        }
      });
    },

    async findDocumentById(propertyId, documentId) {
      const document = await prisma.propertyDocument.findFirst({
        where: { id: documentId, propertyId },
      });

      return document ? toDocumentRecord(document) : null;
    },

    async listDocuments(propertyId) {
      const documents = await prisma.propertyDocument.findMany({
        where: { propertyId },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      });

      return documents.map(toDocumentRecord);
    },

    async createDocument(input: CreateDocumentData) {
      return prisma.$transaction(async (tx) => {
        let sortOrder = input.sortOrder;

        if (sortOrder === undefined) {
          const last = await tx.propertyDocument.findFirst({
            where: { propertyId: input.propertyId },
            orderBy: { sortOrder: 'desc' },
            select: { sortOrder: true },
          });
          sortOrder = await nextSortOrder(last);
        }

        const document = await tx.propertyDocument.create({
          data: {
            propertyId: input.propertyId,
            title: input.title,
            fileUrl: input.fileUrl,
            cloudinaryPublicId: input.cloudinaryPublicId,
            type: input.type,
            isPublic: input.isPublic,
            sortOrder,
          },
        });

        return toDocumentRecord(document);
      });
    },

    async deleteDocument(propertyId, documentId) {
      const result = await prisma.propertyDocument.deleteMany({
        where: { id: documentId, propertyId },
      });

      if (result.count === 0) {
        throw new AppError(404, 'DOCUMENT_NOT_FOUND', 'Property document was not found.');
      }
    },

    async recordAuditLog(entry) {
      await prisma.auditLog.create({
        data: {
          userId: entry.userId,
          action: entry.action,
          entityType: entry.entityType,
          entityId: entry.entityId ?? null,
          newValues:
            entry.newValues === undefined || entry.newValues === null
              ? undefined
              : (entry.newValues as Prisma.InputJsonValue),
          ipAddress: entry.ipAddress ?? null,
          userAgent: entry.userAgent ?? null,
          requestId: entry.requestId ?? null,
        },
      });
    },
  };
}
