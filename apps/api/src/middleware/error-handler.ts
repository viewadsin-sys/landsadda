import { Prisma } from '@prisma/client';
import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';

/**
 * Schemas live in @landsadda/validation, which can resolve its own zod copy in
 * a pnpm workspace, so a cross-package ZodError may fail `instanceof`. Detect
 * both the class and the shape.
 */
function isZodError(error: unknown): error is ZodError {
  if (error instanceof ZodError) {
    return true;
  }

  return (
    error instanceof Error &&
    error.name === 'ZodError' &&
    Array.isArray((error as { issues?: unknown }).issues)
  );
}
import type { ApiFailure } from '@landsadda/shared-types';
import { env } from '../config/env';
import { logger } from '../config/logger';
import { AppError } from '../utils/app-error';
import { buildMeta } from '../utils/api-response';

/** Reached when no route matched the request. */
export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(
    new AppError(404, 'ROUTE_NOT_FOUND', `Route ${req.method} ${req.originalUrl} was not found.`),
  );
};

function sendError(
  res: Parameters<ErrorRequestHandler>[2],
  statusCode: number,
  code: string,
  message: string,
  details?: unknown,
): void {
  const body: ApiFailure = {
    success: false,
    error: {
      code,
      message,
      ...(details === undefined ? {} : { details }),
    },
    meta: buildMeta(res),
  };

  res.status(statusCode).json(body);
}

/**
 * Central error handler. Converts known error types into the standard failure
 * envelope and never exposes stack traces or database internals to clients.
 */
export const errorHandler: ErrorRequestHandler = (error, req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  const requestId = res.locals.requestId;

  if (error instanceof AppError) {
    if (error.statusCode >= 500) {
      logger.error({ requestId, err: error, path: req.originalUrl }, 'Operational server error');
    }

    sendError(res, error.statusCode, error.code, error.message, error.details);
    return;
  }

  if (isZodError(error)) {
    const details = error.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    }));

    sendError(res, 422, 'VALIDATION_ERROR', 'Some fields are invalid.', details);
    return;
  }

  // Multer errors are recognised by name so this handler does not depend on multer.
  if (error instanceof Error && error.name === 'MulterError') {
    const code = (error as { code?: string }).code;

    if (code === 'LIMIT_FILE_SIZE') {
      sendError(res, 413, 'FILE_TOO_LARGE', 'The file is larger than the allowed limit.');
      return;
    }

    sendError(res, 400, 'INVALID_UPLOAD', 'Send one file in the "file" field.');
    return;
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') {
      sendError(res, 409, 'DUPLICATE_RECORD', 'A record with these unique values already exists.');
      return;
    }

    if (error.code === 'P2025') {
      sendError(res, 404, 'NOT_FOUND', 'The requested resource was not found.');
      return;
    }

    if (error.code === 'P2003') {
      sendError(res, 409, 'RELATION_CONFLICT', 'This record is linked to another record.');
      return;
    }
  }

  // Malformed JSON from express.json() surfaces as a SyntaxError with status 400.
  const isMalformedJson =
    error instanceof SyntaxError &&
    'status' in error &&
    (error as { status?: unknown }).status === 400 &&
    'body' in error;

  if (isMalformedJson) {
    sendError(res, 400, 'INVALID_JSON', 'The request body is not valid JSON.');
    return;
  }

  logger.error(
    { requestId, err: error, method: req.method, path: req.originalUrl },
    'Unhandled server error',
  );

  const message = env.isProduction
    ? 'An unexpected error occurred. Please try again later.'
    : error instanceof Error
      ? error.message
      : 'An unexpected error occurred.';

  sendError(res, 500, 'INTERNAL_SERVER_ERROR', message);
};
