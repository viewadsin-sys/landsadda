import { Router, type RequestHandler } from 'express';
import multer from 'multer';
import { createMediaController } from './media.controller';
import { MEDIA_LIMITS, type MediaService } from './media.types';

export interface MediaRouterDependencies {
  authenticate: RequestHandler;
}

export function createMediaRouter(service: MediaService, deps: MediaRouterDependencies): Router {
  const router = Router();
  const controller = createMediaController(service);

  const imageUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MEDIA_LIMITS.imageMaxBytes, files: 1 },
  });
  const documentUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MEDIA_LIMITS.documentMaxBytes, files: 1 },
  });

  // Mounted at /properties before the main property router.
  router.post(
    '/:id/images',
    deps.authenticate,
    imageUpload.single('file'),
    controller.uploadImage,
  );
  router.delete('/:id/images/:imageId', deps.authenticate, controller.deleteImage);

  router.post(
    '/:id/documents',
    deps.authenticate,
    documentUpload.single('file'),
    controller.uploadDocument,
  );
  router.get('/:id/documents', deps.authenticate, controller.listDocuments);
  router.get('/:id/documents/:documentId/download', deps.authenticate, controller.downloadDocument);
  router.delete('/:id/documents/:documentId', deps.authenticate, controller.deleteDocument);

  return router;
}
