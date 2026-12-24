import type {
  AuthSession,
  AuthUser,
  LogoutResult,
  OtpRequestResult,
  OtpVerifyResult,
  PasswordResetResult,
} from '@landsadda/shared-types';
import type {
  ForgotPasswordInput,
  LoginInput,
  OtpRequestInput,
  OtpVerifyInput,
  RegisterInput,
  ResetPasswordInput,
} from '@landsadda/validation';
import { apiRequest } from '../../lib/api-client';

const publicRequest = { skipAuth: true } as const;

export const authApi = {
  register(input: RegisterInput): Promise<AuthSession> {
    return apiRequest<AuthSession>('/auth/register', {
      ...publicRequest,
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  login(input: LoginInput): Promise<AuthSession> {
    return apiRequest<AuthSession>('/auth/login', {
      ...publicRequest,
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  refresh(refreshToken: string): Promise<AuthSession> {
    return apiRequest<AuthSession>('/auth/refresh', {
      ...publicRequest,
      method: 'POST',
      body: JSON.stringify({ refreshToken }),
    });
  },

  logout(refreshToken?: string): Promise<LogoutResult> {
    return apiRequest<LogoutResult>('/auth/logout', {
      ...publicRequest,
      method: 'POST',
      body: JSON.stringify(refreshToken ? { refreshToken } : {}),
    });
  },

  me(): Promise<AuthUser> {
    return apiRequest<AuthUser>('/auth/me');
  },

  forgotPassword(input: ForgotPasswordInput): Promise<OtpRequestResult> {
    return apiRequest<OtpRequestResult>('/auth/forgot-password', {
      ...publicRequest,
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  resetPassword(input: ResetPasswordInput): Promise<PasswordResetResult> {
    return apiRequest<PasswordResetResult>('/auth/reset-password', {
      ...publicRequest,
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  requestOtp(input: OtpRequestInput): Promise<OtpRequestResult> {
    return apiRequest<OtpRequestResult>('/auth/otp/request', {
      ...publicRequest,
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  verifyOtp(input: OtpVerifyInput): Promise<OtpVerifyResult> {
    return apiRequest<OtpVerifyResult>('/auth/otp/verify', {
      ...publicRequest,
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
};
