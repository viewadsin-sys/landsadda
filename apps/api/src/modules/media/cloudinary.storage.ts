import { randomUUID } from 'node:crypto';
import { v2 as cloudinary } from 'cloudinary';
import type { MediaStorage, StoredAsset } from './media.types';

export interface CloudinaryStorageConfig {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
  folder: string;
}

const DOCUMENT_EXTENSIONS: Record<string, string> = {
  'application/pdf': 'pdf',
  'application/msword': 'doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

/**
 * Cloudinary implementation of MediaStorage.
 * Images are public and resized to a 2000 px limit. Documents are uploaded
 * as private "authenticated" raw assets unless they are explicitly public.
 */
export function createCloudinaryStorage(config: CloudinaryStorageConfig): MediaStorage {
  const client = cloudinary;
  client.config({
    cloud_name: config.cloudName,
    api_key: config.apiKey,
    api_secret: config.apiSecret,
    secure: true,
  });

  const uploadBuffer = (
    resourceType: 'image' | 'raw',
    options: Record<string, unknown>,
    buffer: Buffer,
  ): Promise<StoredAsset> =>
    new Promise((resolve, reject) => {
      const stream = client.uploader.upload_stream(
        { resource_type: resourceType, ...options },
        (error, result) => {
          if (error || !result) {
            reject(error ?? new Error('Cloudinary upload failed'));
            return;
          }

          resolve({
            publicId: result.public_id,
            url: result.secure_url,
            width: typeof result.width === 'number' ? result.width : null,
            height: typeof result.height === 'number' ? result.height : null,
            bytes: typeof result.bytes === 'number' ? result.bytes : null,
          });
        },
      );
      stream.end(buffer);
    });

  return {
    uploadImage(input) {
      return uploadBuffer(
        'image',
        {
          folder: `${config.folder}/properties/${input.propertyId}/images`,
          allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
          transformation: [{ width: 2000, height: 2000, crop: 'limit', quality: 'auto' }],
        },
        input.buffer,
      );
    },

    uploadDocument(input) {
      const extension = DOCUMENT_EXTENSIONS[input.mimeType] ?? 'bin';
      const publicId = `${randomUUID()}.${extension}`;

      return uploadBuffer(
        'raw',
        {
          folder: `${config.folder}/properties/${input.propertyId}/documents`,
          public_id: publicId,
          type: input.isPublic ? 'upload' : 'authenticated',
        },
        input.buffer,
      );
    },

    async deleteImage(publicId) {
      await client.uploader.destroy(publicId, { resource_type: 'image', invalidate: true });
    },

    async deleteDocument(publicId, isPublic) {
      await client.uploader.destroy(publicId, {
        resource_type: 'raw',
        type: isPublic ? 'upload' : 'authenticated',
        invalidate: true,
      });
    },

    createPrivateDownloadUrl(publicId, expiresInSeconds) {
      return client.utils.private_download_url(publicId, '', {
        resource_type: 'raw',
        type: 'authenticated',
        expires_at: Math.floor(Date.now() / 1000) + expiresInSeconds,
        attachment: false,
      });
    },
  };
}
