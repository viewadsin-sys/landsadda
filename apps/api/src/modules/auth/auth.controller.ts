import type { AuthSession, LogoutResult } from '@landsadda/shared-types';
import {
  forgotPasswordSchema,
  loginSchema,
  logoutSchema,
  otpRequestSchema,
  otpVerifySchema,
  refreshTokenSchema,
  registerSchema,
  resetPasswordSchema,
} from '@landsadda/validation';
import type { Request, Response } from 'express';
import { sendSuccess } from '../../utils/api-response';
import { asyncHandler } from '../../utils/async-handler';
import type { AuthService, RequestContext } from './auth.types';

export function buildRequestContext(req: Request, res: Response): RequestContext {
  return {
    ipAddress: req.ip ?? null,
    userAgent: req.header('user-agent')?.slice(0, 500) ?? null,
    requestId: res.locals.requestId ?? null,
  };
}

export function createAuthController(service: AuthService) {
  return {
    /** POST /auth/register */
    register: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      const input = registerSchema.parse(req.body);
      const session: AuthSession = await service.register(input, buildRequestContext(req, res));
      sendSuccess(res, session, 201);
    }),

    /** POST /auth/login */
    login: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      const input = loginSchema.parse(req.body);
      const session = await service.login(input, buildRequestContext(req, res));
      sendSuccess(res, session);
    }),

    /** POST /auth/refresh */
    refresh: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      const { refreshToken } = refreshTokenSchema.parse(req.body);
      const session = await service.refresh(refreshToken, buildRequestContext(req, res));
      sendSuccess(res, session);
    }),

    /** POST /auth/logout */
    logout: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      const { refreshToken } = logoutSchema.parse(req.body ?? {});
      const result: LogoutResult = await service.logout(
        refreshToken ?? null,
        buildRequestContext(req, res),
      );
      sendSuccess(res, result);
    }),

    /** GET /auth/me */
    me: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      const user = await service.getProfile(req.user!.id);
      sendSuccess(res, user);
    }),

    /** POST /auth/otp/request */
    requestOtp: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      const input = otpRequestSchema.parse(req.body);
      const result = await service.requestOtp(input, buildRequestContext(req, res));
      sendSuccess(res, result);
    }),

    /** POST /auth/otp/verify */
    verifyOtp: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      const input = otpVerifySchema.parse(req.body);
      const result = await service.verifyOtp(input, buildRequestContext(req, res));
      sendSuccess(res, result);
    }),

    /** POST /auth/forgot-password */
    forgotPassword: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      const input = forgotPasswordSchema.parse(req.body);
      const result = await service.forgotPassword(input, buildRequestContext(req, res));
      sendSuccess(res, result);
    }),

    /** POST /auth/reset-password */
    resetPassword: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      const input = resetPasswordSchema.parse(req.body);
      const result = await service.resetPassword(input, buildRequestContext(req, res));
      sendSuccess(res, result);
    }),
  };
}
