import bcrypt from 'bcryptjs';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { createAuthService } from '../src/modules/auth/auth.service';
import type { AuthService } from '../src/modules/auth/auth.types';
import { createMediaService } from '../src/modules/media/media.service';
import { MEDIA_LIMITS, type MediaService } from '../src/modules/media/media.types';
import { createPropertyService } from '../src/modules/properties/properties.service';
import type { PropertyService } from '../src/modules/properties/properties.types';
import { createFakeMediaStorage, type FakeMediaStorage } from './helpers/fakeMediaStorage';
import {
  createInMemoryAuthRepository,
  type InMemoryAuthRepository,
} from './helpers/inMemoryAuthRepository';
import { createInMemoryMediaRepository, type InMemoryMediaRepository } from './helpers/inMemoryMediaRepository';
import {
  createInMemoryPropertyRepository,
  PROPERTY_FIXTURES,
  type InMemoryPropertyRepository,
} from './helpers/inMemoryPropertyRepository';

const ACCESS_SECRET = 'unit-test-access-secret-that-is-at-least-32-characters';
const REFRESH_SECRET = 'unit-test-refresh-secret-that-is-at-least-32-characters';
const PASSWORD = 'Str0ngPassw0rd!';

const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.from('test-png-body'),
]);
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);
const PDF = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n');

interface Actor {
  id: string;
  token: string;
}

interface Harness {
  app: ReturnType<typeof createApp>;
  authRepository: InMemoryAuthRepository;
  propertyRepository: InMemoryPropertyRepository;
  mediaRepository: InMemoryMediaRepository;
  storage: FakeMediaStorage;
  authService: AuthService;
  propertyService: PropertyService;
  mediaService: MediaService;
  clock: { now: Date };
}

function buildHarness(storageOverride?: FakeMediaStorage | null): Harness {
  const authRepository = createInMemoryAuthRepository();
  const clock = { now: new Date('2026-06-01T10:00:00.000Z') };
  const authService = createAuthService({
    repository: authRepository,
    accessSecret: ACCESS_SECRET,
    refreshSecret: REFRESH_SECRET,
    accessTtlSeconds: 900,
    refreshTtlDays: 30,
    bcryptRounds: 4,
    now: () => new Date(clock.now),
  });
  const propertyRepository = createInMemoryPropertyRepository({
    findUser: async (id) => {
      const account = await authRepository.findUserById(id);
      return account
        ? {
            id: account.id,
            name: account.name,
            email: account.email,
            status: account.status,
            deletedAt: account.deletedAt,
            roles: account.roles.map((role) => role.slug),
          }
        : null;
    },
  });
  const propertyService = createPropertyService({
    repository: propertyRepository,
    now: () => new Date(clock.now),
  });
  const mediaRepository = createInMemoryMediaRepository({ propertyRepository });
  const storage = storageOverride === undefined ? createFakeMediaStorage() : storageOverride;
  const mediaService = createMediaService({
    propertyRepository,
    repository: mediaRepository,
    storage,
  });
  const app = createApp({ authService, propertyService, mediaService });

  return {
    app,
    authRepository,
    propertyRepository,
    mediaRepository,
    storage: storage as FakeMediaStorage,
    authService,
    propertyService,
    mediaService,
    clock,
  };
}

async function createActor(
  harness: Harness,
  name: string,
  email: string,
  roleSlugs: string[],
): Promise<Actor> {
  const passwordHash = await bcrypt.hash(PASSWORD, 4);
  const user = harness.authRepository.addUser({ name, email, passwordHash, roleSlugs });
  const login = await request(harness.app)
    .post('/api/v1/auth/login')
    .send({ email, password: PASSWORD });

  expect(login.status).toBe(200);
  return { id: user.id, token: login.body.data.tokens.accessToken as string };
}

function bearer(token: string): Record<string, string> {
  return { Authorization: `Bearer ${token}` };
}

async function createDraft(harness: Harness, token: string, title = 'Gated Villa Plot in Shadnagar') {
  const response = await request(harness.app)
    .post('/api/v1/properties')
    .set(bearer(token))
    .send({
      title,
      description:
        'A 300 square yard DTCP approved villa plot in a gated layout with blacktop roads and clear title.',
      propertyTypeId: PROPERTY_FIXTURES.propertyTypes.openPlots,
      listingType: 'SALE',
      price: 4500000,
      area: 300,
      areaUnit: 'SQ_YARD',
      locationId: PROPERTY_FIXTURES.locations.shadnagar,
      address: 'Survey 45, Kadthal Road, Shadnagar, Telangana',
    });

  expect(response.status).toBe(201);
  return response.body.data.id as string;
}

async function publish(harness: Harness, token: string, id: string): Promise<void> {
  for (const action of ['submit', 'approve', 'publish']) {
    const response = await request(harness.app)
      .post(`/api/v1/properties/${id}/${action}`)
      .set(bearer(token));
    expect(response.status).toBe(200);
  }
}

async function assign(harness: Harness, adminToken: string, id: string, agentId: string) {
  const response = await request(harness.app)
    .post(`/api/v1/properties/${id}/assign`)
    .set(bearer(adminToken))
    .send({ agentId });
  expect(response.status).toBe(200);
}

function uploadImage(
  harness: Harness,
  token: string,
  propertyId: string,
  options: { buffer?: Buffer; filename?: string; contentType?: string; fields?: Record<string, string> } = {},
) {
  let req = request(harness.app)
    .post(`/api/v1/properties/${propertyId}/images`)
    .set(bearer(token));

  for (const [key, value] of Object.entries(options.fields ?? {})) {
    req = req.field(key, value);
  }

  return req.attach(
    'file',
    options.buffer ?? PNG,
    { filename: options.filename ?? 'plot.png', contentType: options.contentType ?? 'image/png' },
  );
}

function uploadDocument(
  harness: Harness,
  token: string,
  propertyId: string,
  fields: Record<string, string>,
  options: { buffer?: Buffer; filename?: string; contentType?: string } = {},
) {
  let req = request(harness.app)
    .post(`/api/v1/properties/${propertyId}/documents`)
    .set(bearer(token));

  for (const [key, value] of Object.entries(fields)) {
    req = req.field(key, value);
  }

  return req.attach('file', options.buffer ?? PDF, {
    filename: options.filename ?? 'approval.pdf',
    contentType: options.contentType ?? 'application/pdf',
  });
}

describe('Property media uploads and downloads', () => {
  let harness: Harness;
  let admin: Actor;
  let agent: Actor;
  let user: Actor;

  beforeEach(async () => {
    harness = buildHarness();
    admin = await createActor(harness, 'Platform Admin', 'admin@example.com', ['admin']);
    agent = await createActor(harness, 'Ravi Agent', 'agent@example.com', ['agent']);
    user = await createActor(harness, 'Asha User', 'user@example.com', ['user']);
  });

  it('requires authentication and property edit permission for image uploads', async () => {
    const propertyId = await createDraft(harness, admin.token);

    const anonymous = await request(harness.app)
      .post(`/api/v1/properties/${propertyId}/images`)
      .attach('file', PNG, { filename: 'plot.png', contentType: 'image/png' });
    expect(anonymous.status).toBe(401);
    expect(anonymous.body.error.code).toBe('UNAUTHORIZED');

    const plainUser = await uploadImage(harness, user.token, propertyId);
    expect(plainUser.status).toBe(403);
    expect(plainUser.body.error.code).toBe('FORBIDDEN');

    const unassignedAgent = await uploadImage(harness, agent.token, propertyId);
    expect(unassignedAgent.status).toBe(403);

    const missingProperty = await uploadImage(
      harness,
      admin.token,
      '99999999-9999-4999-8999-999999999999',
    );
    expect(missingProperty.status).toBe(404);
    expect(missingProperty.body.error.code).toBe('PROPERTY_NOT_FOUND');

    await assign(harness, admin.token, propertyId, agent.id);
    const assignedAgent = await uploadImage(harness, agent.token, propertyId);
    expect(assignedAgent.status).toBe(201);

    await publish(harness, admin.token, propertyId);
    const published = await uploadImage(harness, agent.token, propertyId);
    expect(published.status).toBe(409);
    expect(published.body.error.code).toBe('INVALID_STATUS_TRANSITION');

    const adminOnPublished = await uploadImage(harness, admin.token, propertyId);
    expect(adminOnPublished.status).toBe(201);
  });

  it('uploads images, keeps one primary image and removes images from Cloudinary', async () => {
    const propertyId = await createDraft(harness, admin.token);

    const first = await uploadImage(harness, admin.token, propertyId, {
      fields: { altText: 'East view', caption: 'Garden plot' },
    });
    expect(first.status).toBe(201);
    expect(first.body.data).toMatchObject({
      altText: 'East view',
      caption: 'Garden plot',
      width: 1200,
      height: 800,
      isPrimary: true,
      sortOrder: 0,
    });
    expect(first.body.data.url).toContain('https://res.cloudinary.com/test-cloud/');
    expect(harness.storage.uploadedImages).toHaveLength(1);

    const second = await uploadImage(harness, admin.token, propertyId, {
      buffer: JPEG,
      filename: 'road.jpg',
      contentType: 'image/jpeg',
      fields: { sortOrder: '2' },
    });
    expect(second.status).toBe(201);
    expect(second.body.data).toMatchObject({ isPrimary: false, sortOrder: 2 });

    const third = await uploadImage(harness, admin.token, propertyId, {
      fields: { isPrimary: 'true' },
    });
    expect(third.status).toBe(201);
    expect(third.body.data.isPrimary).toBe(true);

    const detail = await request(harness.app)
      .get(`/api/v1/properties/id/${propertyId}`)
      .set(bearer(admin.token));
    expect(detail.status).toBe(200);
    expect(detail.body.data.images).toHaveLength(3);
    expect(detail.body.data.primaryImage.id).toBe(third.body.data.id);
    expect(detail.body.data.images.filter((image: { isPrimary: boolean }) => image.isPrimary)).toHaveLength(1);

    const removed = await request(harness.app)
      .delete(`/api/v1/properties/${propertyId}/images/${third.body.data.id}`)
      .set(bearer(admin.token));
    expect(removed.status).toBe(200);
    expect(removed.body.data).toEqual({ deleted: true });
    expect(harness.storage.deletedImages).toEqual([harness.storage.uploadedImages[2]?.publicId]);

    const afterDelete = await request(harness.app)
      .get(`/api/v1/properties/id/${propertyId}`)
      .set(bearer(admin.token));
    expect(afterDelete.body.data.images).toHaveLength(2);
    expect(afterDelete.body.data.primaryImage.id).toBe(first.body.data.id);
    expect(afterDelete.body.data.primaryImage.isPrimary).toBe(true);

    const missing = await request(harness.app)
      .delete(`/api/v1/properties/${propertyId}/images/${third.body.data.id}`)
      .set(bearer(admin.token));
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe('IMAGE_NOT_FOUND');

    expect(harness.mediaRepository.auditLogs.map((entry) => entry.action)).toEqual(
      expect.arrayContaining(['property.image_uploaded', 'property.image_deleted']),
    );
  });

  it('rejects missing, empty, unsupported, spoofed and oversized image files', async () => {
    const propertyId = await createDraft(harness, admin.token);

    const noFile = await request(harness.app)
      .post(`/api/v1/properties/${propertyId}/images`)
      .set(bearer(admin.token))
      .field('altText', 'No file');
    expect(noFile.status).toBe(400);
    expect(noFile.body.error.code).toBe('FILE_REQUIRED');

    const textFile = await uploadImage(harness, admin.token, propertyId, {
      buffer: Buffer.from('hello text file'),
      filename: 'notes.txt',
      contentType: 'text/plain',
    });
    expect(textFile.status).toBe(415);
    expect(textFile.body.error.code).toBe('UNSUPPORTED_MEDIA_TYPE');

    const oneByte = await uploadImage(harness, admin.token, propertyId, {
      buffer: Buffer.from([0x01]),
      contentType: 'image/png',
    });
    expect(oneByte.status).toBe(415);
    expect(oneByte.body.error.code).toBe('UNSUPPORTED_MEDIA_TYPE');

    const spoofed = await uploadImage(harness, admin.token, propertyId, {
      buffer: JPEG,
      filename: 'fake.png',
      contentType: 'image/png',
    });
    expect(spoofed.status).toBe(415);

    const tooLarge = await uploadImage(harness, admin.token, propertyId, {
      buffer: Buffer.alloc(MEDIA_LIMITS.imageMaxBytes + 1, 0xff),
      filename: 'huge.jpg',
      contentType: 'image/jpeg',
    });
    expect(tooLarge.status).toBe(413);
    expect(tooLarge.body.error.code).toBe('FILE_TOO_LARGE');

    const badSort = await uploadImage(harness, admin.token, propertyId, {
      fields: { sortOrder: '-1' },
    });
    expect(badSort.status).toBe(422);
    expect(badSort.body.error.code).toBe('VALIDATION_ERROR');

    expect(harness.storage.uploadedImages).toHaveLength(0);
    expect(harness.mediaRepository.images).toHaveLength(0);
  });

  it('handles storage failures without leaving orphan records', async () => {
    const propertyId = await createDraft(harness, admin.token);

    harness.storage.failNextUpload = true;
    const failedUpload = await uploadImage(harness, admin.token, propertyId);
    expect(failedUpload.status).toBe(502);
    expect(failedUpload.body.error.code).toBe('MEDIA_STORAGE_ERROR');
    expect(harness.mediaRepository.images).toHaveLength(0);
    expect(harness.propertyRepository.properties[0]?.images).toHaveLength(0);

    const uploaded = await uploadImage(harness, admin.token, propertyId);
    expect(uploaded.status).toBe(201);

    harness.storage.failNextDelete = true;
    const failedDelete = await request(harness.app)
      .delete(`/api/v1/properties/${propertyId}/images/${uploaded.body.data.id}`)
      .set(bearer(admin.token));
    expect(failedDelete.status).toBe(502);
    expect(failedDelete.body.error.code).toBe('MEDIA_STORAGE_ERROR');
    expect(harness.mediaRepository.images).toHaveLength(1);

    const retriedDelete = await request(harness.app)
      .delete(`/api/v1/properties/${propertyId}/images/${uploaded.body.data.id}`)
      .set(bearer(admin.token));
    expect(retriedDelete.status).toBe(200);
    expect(harness.mediaRepository.images).toHaveLength(0);
  });

  it('uploads private and public documents and returns signed or direct download URLs', async () => {
    const propertyId = await createDraft(harness, admin.token);
    await assign(harness, admin.token, propertyId, agent.id);

    const privateDoc = await uploadDocument(
      harness,
      admin.token,
      propertyId,
      { title: 'DTCP Approval Certificate', type: 'LEGAL_DOCUMENT' },
    );
    expect(privateDoc.status).toBe(201);
    expect(privateDoc.body.data).toMatchObject({
      propertyId,
      title: 'DTCP Approval Certificate',
      type: 'LEGAL_DOCUMENT',
      isPublic: false,
      sortOrder: 0,
    });
    expect(privateDoc.body.data.fileUrl).toBeUndefined();
    expect(harness.storage.uploadedDocuments[0]?.isPublic).toBe(false);
    expect(harness.storage.uploadedDocuments[0]?.publicId).toContain('/documents/');

    const publicDoc = await uploadDocument(
      harness,
      admin.token,
      propertyId,
      { title: 'Project Brochure', type: 'BROCHURE', isPublic: 'true', sortOrder: '3' },
    );
    expect(publicDoc.status).toBe(201);
    expect(publicDoc.body.data).toMatchObject({ type: 'BROCHURE', isPublic: true, sortOrder: 3 });
    expect(harness.storage.uploadedDocuments[1]?.isPublic).toBe(true);

    const adminList = await request(harness.app)
      .get(`/api/v1/properties/${propertyId}/documents`)
      .set(bearer(admin.token));
    expect(adminList.status).toBe(200);
    expect(adminList.body.data.map((item: { title: string }) => item.title)).toEqual([
      'DTCP Approval Certificate',
      'Project Brochure',
    ]);

    const agentList = await request(harness.app)
      .get(`/api/v1/properties/${propertyId}/documents`)
      .set(bearer(agent.token));
    expect(agentList.status).toBe(200);
    expect(agentList.body.data).toHaveLength(2);

    const plainUserList = await request(harness.app)
      .get(`/api/v1/properties/${propertyId}/documents`)
      .set(bearer(user.token));
    expect(plainUserList.status).toBe(403);

    const privateDownload = await request(harness.app)
      .get(`/api/v1/properties/${propertyId}/documents/${privateDoc.body.data.id}/download`)
      .set(bearer(agent.token));
    expect(privateDownload.status).toBe(200);
    expect(privateDownload.body.data.expiresInSeconds).toBe(MEDIA_LIMITS.privateDownloadTtlSeconds);
    expect(privateDownload.body.data.url).toContain('https://api.cloudinary.com/v1_1/test-cloud/raw/download');
    expect(privateDownload.body.data.url).toContain('expires_in=300');

    const publicDownload = await request(harness.app)
      .get(`/api/v1/properties/${propertyId}/documents/${publicDoc.body.data.id}/download`)
      .set(bearer(admin.token));
    expect(publicDownload.status).toBe(200);
    expect(publicDownload.body.data).toEqual({
      url: harness.storage.uploadedDocuments[1]?.url,
      expiresInSeconds: null,
    });

    const deleted = await request(harness.app)
      .delete(`/api/v1/properties/${propertyId}/documents/${privateDoc.body.data.id}`)
      .set(bearer(admin.token));
    expect(deleted.status).toBe(200);
    expect(harness.storage.deletedDocuments).toEqual([
      { publicId: harness.storage.uploadedDocuments[0]?.publicId, isPublic: false },
    ]);

    const missing = await request(harness.app)
      .get(`/api/v1/properties/${propertyId}/documents/${privateDoc.body.data.id}/download`)
      .set(bearer(admin.token));
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe('DOCUMENT_NOT_FOUND');

    expect(harness.mediaRepository.auditLogs.map((entry) => entry.action)).toEqual(
      expect.arrayContaining(['property.document_uploaded', 'property.document_deleted']),
    );
  });

  it('validates document fields and file types', async () => {
    const propertyId = await createDraft(harness, admin.token);

    const missingTitle = await uploadDocument(harness, admin.token, propertyId, {});
    expect(missingTitle.status).toBe(422);
    expect(missingTitle.body.error.code).toBe('VALIDATION_ERROR');

    const badType = await uploadDocument(harness, admin.token, propertyId, {
      title: 'Some Document',
      type: 'UNKNOWN_TYPE',
    });
    expect(badType.status).toBe(422);

    const unsupported = await uploadDocument(
      harness,
      admin.token,
      propertyId,
      { title: 'Executable File' },
      { buffer: Buffer.from('MZ executable'), filename: 'tool.exe', contentType: 'application/x-msdownload' },
    );
    expect(unsupported.status).toBe(415);
    expect(unsupported.body.error.code).toBe('UNSUPPORTED_MEDIA_TYPE');

    const oversized = await uploadDocument(
      harness,
      admin.token,
      propertyId,
      { title: 'Huge Document' },
      { buffer: Buffer.alloc(MEDIA_LIMITS.documentMaxBytes + 1, 0x25) },
    );
    expect(oversized.status).toBe(413);
    expect(oversized.body.error.code).toBe('FILE_TOO_LARGE');

    const userUpload = await uploadDocument(harness, user.token, propertyId, { title: 'Brochure' });
    expect(userUpload.status).toBe(403);
    expect(harness.storage.uploadedDocuments).toHaveLength(0);
  });

  it('returns 503 when media storage is not configured', async () => {
    const unconfigured = buildHarness(null);
    await createActor(unconfigured, 'Platform Admin', 'admin@example.com', ['admin']);
    const login = await request(unconfigured.app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@example.com', password: PASSWORD });
    expect(login.status).toBe(200);
    const token = login.body.data.tokens.accessToken as string;
    const propertyId = await createDraft(unconfigured, token);

    const upload = await uploadImage(unconfigured, token, propertyId);
    expect(upload.status).toBe(503);
    expect(upload.body.error.code).toBe('MEDIA_NOT_CONFIGURED');

    const document = await uploadDocument(unconfigured, token, propertyId, { title: 'Brochure' });
    expect(document.status).toBe(503);
    expect(document.body.error.code).toBe('MEDIA_NOT_CONFIGURED');
  });
});
