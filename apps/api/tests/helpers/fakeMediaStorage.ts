import type { MediaStorage, StoredAsset } from '../../src/modules/media/media.types';

export interface FakeMediaStorage extends MediaStorage {
  uploadedImages: Array<{ buffer: Buffer; mimeType: string; propertyId: string; publicId: string }>;
  uploadedDocuments: Array<{
    buffer: Buffer;
    mimeType: string;
    propertyId: string;
    isPublic: boolean;
    publicId: string;
    url: string;
  }>;
  deletedImages: string[];
  deletedDocuments: Array<{ publicId: string; isPublic: boolean }>;
  failNextUpload: boolean;
  failNextDelete: boolean;
}

export function createFakeMediaStorage(): FakeMediaStorage {
  let sequence = 0;

  const nextId = (): number => {
    sequence += 1;
    return sequence;
  };

  const storage: FakeMediaStorage = {
    uploadedImages: [],
    uploadedDocuments: [],
    deletedImages: [],
    deletedDocuments: [],
    failNextUpload: false,
    failNextDelete: false,

    async uploadImage(input) {
      if (storage.failNextUpload) {
        storage.failNextUpload = false;
        throw new Error('Cloudinary is unavailable');
      }

      const id = nextId();
      const publicId = `landsadda/properties/${input.propertyId}/images/img-${id}`;
      const asset: StoredAsset = {
        publicId,
        url: `https://res.cloudinary.com/test-cloud/image/upload/v1/${publicId}.jpg`,
        width: 1200,
        height: 800,
        bytes: input.buffer.length,
      };
      storage.uploadedImages.push({ ...input, publicId });
      return asset;
    },

    async uploadDocument(input) {
      if (storage.failNextUpload) {
        storage.failNextUpload = false;
        throw new Error('Cloudinary is unavailable');
      }

      const id = nextId();
      const extension = input.mimeType === 'application/pdf' ? 'pdf' : 'bin';
      const publicId = `landsadda/properties/${input.propertyId}/documents/doc-${id}.${extension}`;
      const delivery = input.isPublic ? 'upload' : 'authenticated';
      const url = `https://res.cloudinary.com/test-cloud/raw/${delivery}/v1/${publicId}`;
      storage.uploadedDocuments.push({ ...input, publicId, url });
      return {
        publicId,
        url,
        width: null,
        height: null,
        bytes: input.buffer.length,
      };
    },

    async deleteImage(publicId) {
      if (storage.failNextDelete) {
        storage.failNextDelete = false;
        throw new Error('Cloudinary is unavailable');
      }

      storage.deletedImages.push(publicId);
    },

    async deleteDocument(publicId, isPublic) {
      if (storage.failNextDelete) {
        storage.failNextDelete = false;
        throw new Error('Cloudinary is unavailable');
      }

      storage.deletedDocuments.push({ publicId, isPublic });
    },

    createPrivateDownloadUrl(publicId, expiresInSeconds) {
      return `https://api.cloudinary.com/v1_1/test-cloud/raw/download?public_id=${encodeURIComponent(publicId)}&expires_in=${expiresInSeconds}`;
    },
  };

  return storage;
}
