import { changePasswordSchema, updateProfileSchema } from '@landsadda/validation';
import type { Request, Response } from 'express';
import { sendSuccess } from '../../utils/api-response';
import { asyncHandler } from '../../utils/async-handler';
import { buildRequestContext } from '../auth/auth.controller';
import type { AuthService } from '../auth/auth.types';

export function createUsersController(service: AuthService) {
  return {
    /** GET /users/me */
    getMe: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      const user = await service.getProfile(req.user!.id);
      sendSuccess(res, user);
    }),

    /** PATCH /users/me */
    updateMe: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      const input = updateProfileSchema.parse(req.body);
      const user = await service.updateProfile(req.user!.id, input, buildRequestContext(req, res));
      sendSuccess(res, user);
    }),

    /** PUT /users/me/password */
    changePassword: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      const input = changePasswordSchema.parse(req.body);
      const result = await service.changePassword(
        req.user!.id,
        input,
        buildRequestContext(req, res),
      );
      sendSuccess(res, result);
    }),
  };
}
