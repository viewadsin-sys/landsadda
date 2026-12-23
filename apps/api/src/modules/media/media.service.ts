import type {
  DocumentDownloadResult,
  MediaDeleteResult,
  PropertyDocumentSummary,
  PropertyImageSummary,
} from '@landsadda/shared-types';
import type {
  UploadDocumentFieldsInput,
  UploadImageFieldsInput,
} from '@landsadda/validation';
import { logger } from '../../config/logger';
import { AppError } from '../../utils/app-error';
import { hasPermission } from '../auth/auth.permissions';
import type { AuditLogEntry, AuthenticatedUser } from '../auth/auth.types';
import type { PropertyRecord } from '../properties/properties.types';
import {
  MEDIA_LIMITS,
  type MediaRepository,
  type MediaService,
  type MediaServiceOptions,
  type MediaStorage,
  type PropertyDocumentRecord,
  type UploadedFile,
} from './media.types';

const EDITABLE_STATUSES: PropertyRecord['status'][] = ['DRAFT', 'PENDING_APPROVAL', 'REJECTED'];

const IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

const DOCUMENT_MIME_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const OLE_SIGNATURE = Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);

function isJpeg(buffer: Buffer): boolean {
  return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
}

function isPng(buffer: Buffer): boolean {
  return buffer.length >= 8 && buffer.subarray(0, 8).equals(PNG_SIGNATURE);
}

function isWebp(buffer: Buffer): boolean {
  return (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  );
}

function isPdf(buffer: Buffer): boolean {
  return buffer.length >= 5 && buffer.subarray(0, 5).toString('ascii') === '%PDF-';
}

function isZip(buffer: Buffer): boolean {
  return (
    buffer.length >= 4 &&
    buffer[0] === 0x50 &&
    buffer[1] === 0x4b &&
    [0x03, 0x05, 0x07].includes(buffer[2] ?? -1) &&
    [0x04, 0x06, 0x08].includes(buffer[3] ?? -1)
  );
}

function isOle(buffer: Buffer): boolean {
  return buffer.length >= 8 && buffer.subarray(0, 8).equals(OLE_SIGNATURE);
}

function matchesMimeType(mimeType: string, buffer: Buffer): boolean {
  switch (mimeType) {
    case 'image/jpeg':
      return isJpeg(buffer);
    case 'image/png':
      return isPng(buffer);
    case 'image/webp':
      return isWebp(buffer);
    case 'application/pdf':
      return isPdf(buffer);
    case 'application/msword':
      return isOle(buffer);
    case 'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
      return isZip(buffer);
    default:
      return false;
  }
}

function validateFile(
  file: UploadedFile,
  options: { allowedMimeTypes: readonly string[]; maxBytes: number },
): void {
  if (file.size === 0 || file.buffer.length === 0) {
    throw new AppError(400, 'INVALID_FILE', 'The uploaded file is empty.');
  }

  if (file.size > options.maxBytes || file.buffer.length > options.maxBytes) {
    throw new AppError(413, 'FILE_TOO_LARGE', 'The file is larger than the allowed limit.');
  }

  if (
    !options.allowedMimeTypes.includes(file.mimeType) ||
    !matchesMimeType(file.mimeType, file.buffer)
  ) {
    throw new AppError(
      415,
      'UNSUPPORTED_MEDIA_TYPE',
      'This file type is not allowed. Upload JPEG, PNG or WebP images.',
    );
  }
}

function toImageSummary(image: PropertyImageSummary): PropertyImageSummary {
  return {
    id: image.id,
    url: image.url,
    altText: image.altText,
    caption: image.caption,
    width: image.width,
    height: image.height,
    isPrimary: image.isPrimary,
    sortOrder: image.sortOrder,
  };
}

function toDocumentSummary(document: PropertyDocumentRecord): PropertyDocumentSummary {
  return {
    id: document.id,
    propertyId: document.propertyId,
    title: document.title,
    type: document.type,
    isPublic: document.isPublic,
    sortOrder: document.sortOrder,
    createdAt: document.createdAt.toISOString(),
    updatedAt: document.updatedAt.toISOString(),
  };
}

export function createMediaService(options: MediaServiceOptions): MediaService {
  const { propertyRepository, repository, storage } = options;

  const recordAudit = async (entry: AuditLogEntry): Promise<void> => {
    try {
      await repository.recordAuditLog(entry);
    } catch (error) {
      logger.warn({ err: error }, 'Failed to write media audit log entry');
    }
  };

  const audit = (
    user: AuthenticatedUser,
    action: string,
    propertyId: string,
    newValues?: Record<string, unknown>,
  ): Promise<void> =>
    recordAudit({
      userId: user.id,
      action,
      entityType: 'property',
      entityId: propertyId,
      newValues: newValues ?? null,
    });

  const requireStorage = (): MediaStorage => {
    if (!storage) {
      throw new AppError(
        503,
        'MEDIA_NOT_CONFIGURED',
        'Media storage is not configured on this server.',
      );
    }

    return storage;
  };

  const requireProperty = async (propertyId: string): Promise<PropertyRecord> => {
    const property = await propertyRepository.findPropertyById(propertyId);

    if (!property) {
      throw new AppError(404, 'PROPERTY_NOT_FOUND', 'Property was not found.');
    }

    return property;
  };

  const authorizeEdit = (user: AuthenticatedUser, property: PropertyRecord): void => {
    if (hasPermission(user, 'properties.update')) {
      return;
    }

    const assignedAgent =
      hasPermission(user, 'properties.update.assigned') && property.assignedAgentId === user.id;

    if (!assignedAgent) {
      throw new AppError(403, 'FORBIDDEN', 'You do not have permission to do this.');
    }

    if (!EDITABLE_STATUSES.includes(property.status)) {
      throw new AppError(
        409,
        'INVALID_STATUS_TRANSITION',
        'This property cannot be edited in its current status.',
      );
    }
  };

  const authorizeRead = (user: AuthenticatedUser, property: PropertyRecord): void => {
    if (hasPermission(user, 'properties.read')) {
      return;
    }

    const assignedAgent =
      hasPermission(user, 'properties.read.assigned') && property.assignedAgentId === user.id;

    if (!assignedAgent) {
      throw new AppError(403, 'FORBIDDEN', 'You do not have permission to do this.');
    }
  };

  const withStorageError = async <T>(label: string, action: () => Promise<T>): Promise<T> => {
    try {
      return await action();
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }

      logger.error({ err: error }, `Media storage ${label} failed`);
      throw new AppError(
        502,
        'MEDIA_STORAGE_ERROR',
        'The media service could not complete this request. Try again.',
      );
    }
  };

  return {
    async uploadImage(user, propertyId, fields, file) {
      const property = await requireProperty(propertyId);
      authorizeEdit(user, property);

      const mediaStorage = requireStorage();
      validateFile(file, {
        allowedMimeTypes: IMAGE_MIME_TYPES,
        maxBytes: MEDIA_LIMITS.imageMaxBytes,
      });

      const stored = await withStorageError('upload', () =>
        mediaStorage.uploadImage({
          buffer: file.buffer,
          mimeType: file.mimeType,
          propertyId: property.id,
        }),
      );

      let image;

      try {
        image = await repository.createImage({
          propertyId: property.id,
          url: stored.url,
          cloudinaryPublicId: stored.publicId,
          altText: fields.altText ?? null,
          caption: fields.caption ?? null,
          width: stored.width,
          height: stored.height,
          isPrimary: fields.isPrimary ?? false,
          sortOrder: fields.sortOrder,
        });
      } catch (error) {
        try {
          await mediaStorage.deleteImage(stored.publicId);
        } catch (cleanupError) {
          logger.warn({ err: cleanupError, publicId: stored.publicId }, 'Orphan image cleanup failed');
        }
        throw error;
      }

      await audit(user, 'property.image_uploaded', property.id, {
        imageId: image.id,
        isPrimary: image.isPrimary,
      });

      return toImageSummary(image);
    },

    async deleteImage(user, propertyId, imageId) {
      const property = await requireProperty(propertyId);
      authorizeEdit(user, property);

      const image = await repository.findImageById(property.id, imageId);

      if (!image) {
        throw new AppError(404, 'IMAGE_NOT_FOUND', 'Property image was not found.');
      }

      if (image.cloudinaryPublicId) {
        const mediaStorage = requireStorage();
        await withStorageError('delete', () => mediaStorage.deleteImage(image.cloudinaryPublicId!));
      }

      await repository.deleteImage(property.id, image.id);
      await audit(user, 'property.image_deleted', property.id, { imageId: image.id });

      return { deleted: true };
    },

    async uploadDocument(user, propertyId, fields, file) {
      const property = await requireProperty(propertyId);
      authorizeEdit(user, property);

      const mediaStorage = requireStorage();
      validateFile(file, {
        allowedMimeTypes: DOCUMENT_MIME_TYPES,
        maxBytes: MEDIA_LIMITS.documentMaxBytes,
      });

      const stored = await withStorageError('upload', () =>
        mediaStorage.uploadDocument({
          buffer: file.buffer,
          mimeType: file.mimeType,
          propertyId: property.id,
          isPublic: fields.isPublic,
        }),
      );

      let document;

      try {
        document = await repository.createDocument({
          propertyId: property.id,
          title: fields.title,
          fileUrl: stored.url,
          cloudinaryPublicId: stored.publicId,
          type: fields.type,
          isPublic: fields.isPublic,
          sortOrder: fields.sortOrder,
        });
      } catch (error) {
        try {
          await mediaStorage.deleteDocument(stored.publicId, fields.isPublic);
        } catch (cleanupError) {
          logger.warn(
            { err: cleanupError, publicId: stored.publicId },
            'Orphan document cleanup failed',
          );
        }
        throw error;
      }

      await audit(user, 'property.document_uploaded', property.id, {
        documentId: document.id,
        type: document.type,
        isPublic: document.isPublic,
      });

      return toDocumentSummary(document);
    },

    async listDocuments(user, propertyId) {
      const property = await requireProperty(propertyId);
      authorizeRead(user, property);

      const documents = await repository.listDocuments(property.id);
      return documents.map(toDocumentSummary);
    },

    async downloadDocument(user, propertyId, documentId): Promise<DocumentDownloadResult> {
      const property = await requireProperty(propertyId);
      authorizeRead(user, property);

      const document = await repository.findDocumentById(property.id, documentId);

      if (!document) {
        throw new AppError(404, 'DOCUMENT_NOT_FOUND', 'Property document was not found.');
      }

      if (document.isPublic) {
        return { url: document.fileUrl, expiresInSeconds: null };
      }

      const mediaStorage = requireStorage();

      if (!document.cloudinaryPublicId) {
        throw new AppError(502, 'MEDIA_STORAGE_ERROR', 'This document cannot be downloaded.');
      }

      const url = await withStorageError('download', async () =>
        mediaStorage.createPrivateDownloadUrl(
          document.cloudinaryPublicId!,
          MEDIA_LIMITS.privateDownloadTtlSeconds,
        ),
      );

      return { url, expiresInSeconds: MEDIA_LIMITS.privateDownloadTtlSeconds };
    },

    async deleteDocument(user, propertyId, documentId): Promise<MediaDeleteResult> {
      const property = await requireProperty(propertyId);
      authorizeEdit(user, property);

      const document = await repository.findDocumentById(property.id, documentId);

      if (!document) {
        throw new AppError(404, 'DOCUMENT_NOT_FOUND', 'Property document was not found.');
      }

      if (document.cloudinaryPublicId) {
        const mediaStorage = requireStorage();
        await withStorageError('delete', () =>
          mediaStorage.deleteDocument(document.cloudinaryPublicId!, document.isPublic),
        );
      }

      await repository.deleteDocument(property.id, document.id);
      await audit(user, 'property.document_deleted', property.id, { documentId: document.id });

      return { deleted: true };
    },
  };
}
