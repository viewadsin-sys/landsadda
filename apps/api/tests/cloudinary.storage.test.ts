import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  config: vi.fn(),
  uploadStream: vi.fn(),
  destroy: vi.fn(),
  privateDownloadUrl: vi.fn(
    (_publicId: string, _format: string, _options: Record<string, unknown>) =>
      'https://api.cloudinary.com/v1_1/test-cloud/raw/download?signed=1',
  ),
}));

vi.mock('cloudinary', () => ({
  v2: {
    config: mocks.config,
    uploader: { upload_stream: mocks.uploadStream, destroy: mocks.destroy },
    utils: { private_download_url: mocks.privateDownloadUrl },
  },
}));

import { createCloudinaryStorage } from '../src/modules/media/cloudinary.storage';

const PROPERTY_ID = '11111111-1111-4111-8111-111111111111';
const CONFIG = {
  cloudName: 'test-cloud',
  apiKey: 'test-key',
  apiSecret: 'test-secret',
  folder: 'landsadda',
};

let capturedOptions: Record<string, unknown> | undefined;
let capturedBuffer: Buffer | undefined;

function mockUploadResult(result: Record<string, unknown>) {
  mocks.uploadStream.mockImplementationOnce(
    (options: Record<string, unknown>, callback: (error: unknown, value: unknown) => void) => ({
      end(buffer: Buffer) {
        capturedOptions = options;
        capturedBuffer = buffer;
        callback(undefined, result);
      },
    }),
  );
}

describe('Cloudinary media storage adapter', () => {
  beforeEach(() => {
    capturedOptions = undefined;
    capturedBuffer = undefined;
    mocks.config.mockClear();
    mocks.uploadStream.mockReset();
    mocks.destroy.mockReset();
    mocks.privateDownloadUrl.mockClear();
  });

  it('configures the SDK with secure credentials', () => {
    createCloudinaryStorage(CONFIG);

    expect(mocks.config).toHaveBeenCalledWith({
      cloud_name: 'test-cloud',
      api_key: 'test-key',
      api_secret: 'test-secret',
      secure: true,
    });
  });

  it('uploads images into the property folder with limits and transformations', async () => {
    mockUploadResult({
      public_id: 'landsadda/properties/p/images/img',
      secure_url: 'https://res.cloudinary.com/test-cloud/image/upload/v1/img.jpg',
      width: 1600,
      height: 900,
      bytes: 1234,
    });
    const storage = createCloudinaryStorage(CONFIG);
    const buffer = Buffer.from('image-bytes');

    const stored = await storage.uploadImage({
      buffer,
      mimeType: 'image/jpeg',
      propertyId: PROPERTY_ID,
    });

    expect(capturedBuffer).toBe(buffer);
    expect(capturedOptions).toMatchObject({
      resource_type: 'image',
      folder: `landsadda/properties/${PROPERTY_ID}/images`,
      allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
      transformation: [{ width: 2000, height: 2000, crop: 'limit', quality: 'auto' }],
    });
    expect(stored).toEqual({
      publicId: 'landsadda/properties/p/images/img',
      url: 'https://res.cloudinary.com/test-cloud/image/upload/v1/img.jpg',
      width: 1600,
      height: 900,
      bytes: 1234,
    });
  });

  it('uploads private documents as authenticated raw assets and public ones as uploads', async () => {
    mockUploadResult({
      public_id: 'landsadda/properties/p/documents/doc.pdf',
      secure_url: 'https://res.cloudinary.com/test-cloud/raw/authenticated/v1/doc.pdf',
      bytes: 2048,
    });
    const storage = createCloudinaryStorage(CONFIG);

    const privateDoc = await storage.uploadDocument({
      buffer: Buffer.from('%PDF-1.4'),
      mimeType: 'application/pdf',
      propertyId: PROPERTY_ID,
      isPublic: false,
    });

    expect(capturedOptions).toMatchObject({
      resource_type: 'raw',
      type: 'authenticated',
      folder: `landsadda/properties/${PROPERTY_ID}/documents`,
    });
    expect(capturedOptions?.public_id).toMatch(/^[0-9a-f-]{36}\.pdf$/);
    expect(privateDoc).toMatchObject({ width: null, height: null, bytes: 2048 });

    mockUploadResult({
      public_id: 'landsadda/properties/p/documents/brochure.pdf',
      secure_url: 'https://res.cloudinary.com/test-cloud/raw/upload/v1/brochure.pdf',
      bytes: 1024,
    });

    await storage.uploadDocument({
      buffer: Buffer.from('%PDF-1.4'),
      mimeType: 'application/pdf',
      propertyId: PROPERTY_ID,
      isPublic: true,
    });

    expect(capturedOptions).toMatchObject({
      resource_type: 'raw',
      type: 'upload',
      folder: `landsadda/properties/${PROPERTY_ID}/documents`,
    });
  });

  it('destroys images and documents with the matching resource and delivery types', async () => {
    const storage = createCloudinaryStorage(CONFIG);

    await storage.deleteImage('landsadda/images/img');
    expect(mocks.destroy).toHaveBeenCalledWith('landsadda/images/img', {
      resource_type: 'image',
      invalidate: true,
    });

    await storage.deleteDocument('landsadda/documents/private.pdf', false);
    expect(mocks.destroy).toHaveBeenLastCalledWith('landsadda/documents/private.pdf', {
      resource_type: 'raw',
      type: 'authenticated',
      invalidate: true,
    });

    await storage.deleteDocument('landsadda/documents/public.pdf', true);
    expect(mocks.destroy).toHaveBeenLastCalledWith('landsadda/documents/public.pdf', {
      resource_type: 'raw',
      type: 'upload',
      invalidate: true,
    });
  });

  it('creates expiring signed download URLs for private documents', () => {
    const storage = createCloudinaryStorage(CONFIG);
    const before = Math.floor(Date.now() / 1000);

    const url = storage.createPrivateDownloadUrl('landsadda/documents/doc.pdf', 300);

    expect(url).toBe('https://api.cloudinary.com/v1_1/test-cloud/raw/download?signed=1');
    expect(mocks.privateDownloadUrl).toHaveBeenCalledWith(
      'landsadda/documents/doc.pdf',
      '',
      expect.objectContaining({
        resource_type: 'raw',
        type: 'authenticated',
        attachment: false,
        expires_at: expect.any(Number),
      }),
    );
    const options = mocks.privateDownloadUrl.mock.calls[0]?.[2] as { expires_at: number };
    expect(options.expires_at).toBeGreaterThanOrEqual(before + 300);
    expect(options.expires_at).toBeLessThanOrEqual(before + 302);
  });
});
