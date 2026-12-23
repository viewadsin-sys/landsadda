import type {
  DocumentDownloadResult,
  DocumentTypeValue,
  MediaDeleteResult,
  PropertyDocumentSummary,
  PropertyImageSummary,
} from '@landsadda/shared-types';
import type {
  UploadDocumentFieldsInput,
  UploadImageFieldsInput,
} from '@landsadda/validation';
import type { AuditLogEntry, AuthenticatedUser } from '../auth/auth.types';
import type { PropertyImageRecord, PropertyRepository } from '../properties/properties.types';

export const MEDIA_LIMITS = {
  imageMaxBytes: 5 * 1024 * 1024,
  documentMaxBytes: 10 * 1024 * 1024,
  privateDownloadTtlSeconds: 300,
} as const;

export interface UploadedFile {
  buffer: Buffer;
  mimeType: string;
  size: number;
  originalName?: string;
}

export interface StoredAsset {
  publicId: string;
  url: string;
  width: number | null;
  height: number | null;
  bytes: number | null;
}

/** Storage contract. Production uses Cloudinary; tests use an in-memory fake. */
export interface MediaStorage {
  uploadImage(input: { buffer: Buffer; mimeType: string; propertyId: string }): Promise<StoredAsset>;
  uploadDocument(input: {
    buffer: Buffer;
    mimeType: string;
    propertyId: string;
    isPublic: boolean;
  }): Promise<StoredAsset>;
  deleteImage(publicId: string): Promise<void>;
  deleteDocument(publicId: string, isPublic: boolean): Promise<void>;
  createPrivateDownloadUrl(publicId: string, expiresInSeconds: number): Promise<string> | string;
}

export interface PropertyDocumentRecord {
  id: string;
  propertyId: string;
  title: string;
  fileUrl: string;
  cloudinaryPublicId: string | null;
  type: DocumentTypeValue;
  isPublic: boolean;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateImageData {
  propertyId: string;
  url: string;
  cloudinaryPublicId: string;
  altText: string | null;
  caption: string | null;
  width: number | null;
  height: number | null;
  isPrimary: boolean;
  sortOrder?: number;
}

export interface CreateDocumentData {
  propertyId: string;
  title: string;
  fileUrl: string;
  cloudinaryPublicId: string;
  type: DocumentTypeValue;
  isPublic: boolean;
  sortOrder?: number;
}

export interface MediaRepository {
  findImageById(propertyId: string, imageId: string): Promise<PropertyImageRecord | null>;
  createImage(data: CreateImageData): Promise<PropertyImageRecord>;
  /** Deletes the image and promotes the next image to primary when needed. */
  deleteImage(propertyId: string, imageId: string): Promise<void>;
  findDocumentById(propertyId: string, documentId: string): Promise<PropertyDocumentRecord | null>;
  listDocuments(propertyId: string): Promise<PropertyDocumentRecord[]>;
  createDocument(data: CreateDocumentData): Promise<PropertyDocumentRecord>;
  deleteDocument(propertyId: string, documentId: string): Promise<void>;
  recordAuditLog(entry: AuditLogEntry): Promise<void>;
}

export interface MediaServiceOptions {
  propertyRepository: PropertyRepository;
  repository: MediaRepository;
  storage: MediaStorage | null;
  now?: () => Date;
}

export interface MediaService {
  uploadImage(
    user: AuthenticatedUser,
    propertyId: string,
    fields: UploadImageFieldsInput,
    file: UploadedFile,
  ): Promise<PropertyImageSummary>;
  deleteImage(
    user: AuthenticatedUser,
    propertyId: string,
    imageId: string,
  ): Promise<MediaDeleteResult>;
  uploadDocument(
    user: AuthenticatedUser,
    propertyId: string,
    fields: UploadDocumentFieldsInput,
    file: UploadedFile,
  ): Promise<PropertyDocumentSummary>;
  listDocuments(user: AuthenticatedUser, propertyId: string): Promise<PropertyDocumentSummary[]>;
  downloadDocument(
    user: AuthenticatedUser,
    propertyId: string,
    documentId: string,
  ): Promise<DocumentDownloadResult>;
  deleteDocument(
    user: AuthenticatedUser,
    propertyId: string,
    documentId: string,
  ): Promise<MediaDeleteResult>;
}
