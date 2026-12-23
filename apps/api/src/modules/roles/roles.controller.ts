import type { Request, Response } from 'express';
import { sendSuccess } from '../../utils/api-response';
import { asyncHandler } from '../../utils/async-handler';
import type { AuthService } from '../auth/auth.types';

export function createRolesController(service: AuthService) {
  return {
    /** GET /roles */
    list: asyncHandler(async (_req: Request, res: Response): Promise<void> => {
      const roles = await service.listRoles();
      sendSuccess(res, roles);
    }),
  };
}
