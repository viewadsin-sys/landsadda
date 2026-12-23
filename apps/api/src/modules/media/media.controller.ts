import { uploadDocumentFieldsSchema, uploadImageFieldsSchema } from '@landsadda/validation';
import type { Request, Response } from 'express';
import { AppError } from '../../utils/app-error';
import { sendSuccess } from '../../utils/api-response';
import { asyncHandler } from '../../utils/async-handler';
import type { MediaService, UploadedFile } from './media.types';

function propertyIdOf(req: Request): string {
  return String(req.params.id ?? '');
}

function fileOf(req: Request): UploadedFile {
  const file = req.file;

  if (!file) {
    throw new AppError(400, 'FILE_REQUIRED', 'Attach a file in the "file" field.');
  }

  return {
    buffer: file.buffer,
    mimeType: file.mimetype,
    size: file.size,
    originalName: file.originalname,
  };
}

export function createMediaController(service: MediaService) {
  return {
    /** POST /properties/:id/images */
    uploadImage: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      const fields = uploadImageFieldsSchema.parse(req.body ?? {});
      const image = await service.uploadImage(
        req.user!,
        propertyIdOf(req),
        fields,
        fileOf(req),
      );
      sendSuccess(res, image, 201);
    }),

    /** DELETE /properties/:id/images/:imageId */
    deleteImage: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      const imageId = String(req.params.imageId ?? '');
      sendSuccess(res, await service.deleteImage(req.user!, propertyIdOf(req), imageId));
    }),

    /** POST /properties/:id/documents */
    uploadDocument: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      const fields = uploadDocumentFieldsSchema.parse(req.body ?? {});
      const document = await service.uploadDocument(
        req.user!,
        propertyIdOf(req),
        fields,
        fileOf(req),
      );
      sendSuccess(res, document, 201);
    }),

    /** GET /properties/:id/documents */
    listDocuments: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      sendSuccess(res, await service.listDocuments(req.user!, propertyIdOf(req)));
    }),

    /** GET /properties/:id/documents/:documentId/download */
    downloadDocument: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      const documentId = String(req.params.documentId ?? '');
      sendSuccess(res, await service.downloadDocument(req.user!, propertyIdOf(req), documentId));
    }),

    /** DELETE /properties/:id/documents/:documentId */
    deleteDocument: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      const documentId = String(req.params.documentId ?? '');
      sendSuccess(res, await service.deleteDocument(req.user!, propertyIdOf(req), documentId));
    }),
  };
}
