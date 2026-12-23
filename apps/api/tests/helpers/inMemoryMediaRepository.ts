import { randomUUID } from 'node:crypto';
import { AppError } from '../../src/utils/app-error';
import type { AuditLogEntry } from '../../src/modules/auth/auth.types';
import type { PropertyImageRecord } from '../../src/modules/properties/properties.types';
import type {
  CreateDocumentData,
  CreateImageData,
  MediaRepository,
  PropertyDocumentRecord,
} from '../../src/modules/media/media.types';
import type { InMemoryPropertyRepository } from './inMemoryPropertyRepository';

interface StoredImage extends PropertyImageRecord {
  propertyId: string;
  seq: number;
}

interface StoredDocument extends PropertyDocumentRecord {
  seq: number;
}

export interface InMemoryMediaRepository extends MediaRepository {
  images: StoredImage[];
  documents: StoredDocument[];
  auditLogs: AuditLogEntry[];
}

export interface InMemoryMediaRepositoryOptions {
  /** When supplied, uploaded images are mirrored into the property detail record. */
  propertyRepository?: InMemoryPropertyRepository;
}

export function createInMemoryMediaRepository(
  options: InMemoryMediaRepositoryOptions = {},
): InMemoryMediaRepository {
  const images: StoredImage[] = [];
  const documents: StoredDocument[] = [];
  const auditLogs: AuditLogEntry[] = [];
  let imageSeq = 0;
  let documentSeq = 0;

  const syncPropertyImages = (propertyId: string): void => {
    const property = options.propertyRepository?.properties.find((item) => item.id === propertyId);

    if (!property) {
      return;
    }

    property.images = images
      .filter((image) => image.propertyId === propertyId)
      .sort(
        (left, right) =>
          Number(right.isPrimary) - Number(left.isPrimary) ||
          left.sortOrder - right.sortOrder ||
          left.seq - right.seq,
      )
      .map(({ propertyId: _propertyId, seq: _seq, ...image }) => ({ ...image }));
  };

  return {
    images,
    documents,
    auditLogs,

    async findImageById(propertyId, imageId) {
      const image = images.find((item) => item.propertyId === propertyId && item.id === imageId);
      return image ? structuredClone(image) : null;
    },

    async createImage(input: CreateImageData) {
      const existing = images.filter((item) => item.propertyId === input.propertyId);
      const isPrimary = existing.length === 0 || input.isPrimary;

      if (isPrimary) {
        for (const image of existing) {
          image.isPrimary = false;
        }
      }

      const sortOrder = input.sortOrder ?? (existing.length > 0 ? Math.max(...existing.map((item) => item.sortOrder)) + 1 : 0);
      imageSeq += 1;

      const record: StoredImage = {
        id: randomUUID(),
        propertyId: input.propertyId,
        url: input.url,
        cloudinaryPublicId: input.cloudinaryPublicId,
        altText: input.altText,
        caption: input.caption,
        width: input.width,
        height: input.height,
        isPrimary,
        sortOrder,
        seq: imageSeq,
      };

      images.push(record);
      syncPropertyImages(input.propertyId);
      return structuredClone(record);
    },

    async deleteImage(propertyId, imageId) {
      const index = images.findIndex((item) => item.propertyId === propertyId && item.id === imageId);

      if (index < 0) {
        throw new AppError(404, 'IMAGE_NOT_FOUND', 'Property image was not found.');
      }

      const [removed] = images.splice(index, 1);

      if (removed?.isPrimary) {
        const next = images
          .filter((item) => item.propertyId === propertyId)
          .sort((left, right) => left.sortOrder - right.sortOrder || left.seq - right.seq)[0];

        if (next) {
          next.isPrimary = true;
        }
      }

      syncPropertyImages(propertyId);
    },

    async findDocumentById(propertyId, documentId) {
      const document = documents.find(
        (item) => item.propertyId === propertyId && item.id === documentId,
      );
      return document ? structuredClone(document) : null;
    },

    async listDocuments(propertyId) {
      return documents
        .filter((item) => item.propertyId === propertyId)
        .sort((left, right) => left.sortOrder - right.sortOrder || left.seq - right.seq)
        .map((item) => structuredClone(item));
    },

    async createDocument(input: CreateDocumentData) {
      const existing = documents.filter((item) => item.propertyId === input.propertyId);
      const now = new Date();
      documentSeq += 1;

      const record: StoredDocument = {
        id: randomUUID(),
        propertyId: input.propertyId,
        title: input.title,
        fileUrl: input.fileUrl,
        cloudinaryPublicId: input.cloudinaryPublicId,
        type: input.type,
        isPublic: input.isPublic,
        sortOrder:
          input.sortOrder ??
          (existing.length > 0 ? Math.max(...existing.map((item) => item.sortOrder)) + 1 : 0),
        createdAt: now,
        updatedAt: now,
        seq: documentSeq,
      };

      documents.push(record);
      return structuredClone(record);
    },

    async deleteDocument(propertyId, documentId) {
      const index = documents.findIndex(
        (item) => item.propertyId === propertyId && item.id === documentId,
      );

      if (index < 0) {
        throw new AppError(404, 'DOCUMENT_NOT_FOUND', 'Property document was not found.');
      }

      documents.splice(index, 1);
    },

    async recordAuditLog(entry) {
      auditLogs.push(structuredClone(entry));
    },
  };
}
