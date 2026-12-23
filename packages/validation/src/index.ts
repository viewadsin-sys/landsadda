import { z } from 'zod';

/**
 * Shared validation primitives used by the API and by React Hook Form.
 * Feature-specific schemas will be added here as each sprint is built.
 */

export const uuidSchema = z.string().uuid('Must be a valid UUID');

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email('Enter a valid email address')
  .max(254, 'Email address is too long');

/** Accepts Indian mobile numbers with an optional +91 / 0 prefix. */
export const indianMobileSchema = z
  .string()
  .trim()
  .transform((value) => value.replace(/[\s-]/g, ''))
  .refine(
    (value) => /^(?:\+91|0)?[6-9]\d{9}$/.test(value),
    'Enter a valid 10-digit Indian mobile number',
  );

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2, 'Slug is too short')
  .max(220, 'Slug is too long')
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and single hyphens only');

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(12),
});

export type PaginationQuery = z.infer<typeof paginationQuerySchema>;

export const idParamSchema = z.object({
  id: uuidSchema,
});

export type IdParam = z.infer<typeof idParamSchema>;

/* -------------------------------------------------------------------------- */
/*                              Authentication                                */
/* -------------------------------------------------------------------------- */

/** bcrypt only uses the first 72 bytes, so longer passwords are rejected. */
export const passwordSchema = z
  .string()
  .min(8, 'Password must contain at least 8 characters')
  .max(72, 'Password must contain at most 72 characters')
  .regex(/[A-Za-z]/, 'Password must contain at least one letter')
  .regex(/\d/, 'Password must contain at least one number');

/** Treats an empty string as "not provided". */
const optionalText = <T extends z.ZodTypeAny>(schema: T) =>
  z.preprocess((value) => (typeof value === 'string' && value.trim() === '' ? undefined : value), schema.optional());

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must contain at least 2 characters').max(120, 'Name is too long'),
  email: emailSchema,
  phone: optionalText(indianMobileSchema),
  password: passwordSchema,
});

export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Enter your password').max(72, 'Password is too long'),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const refreshTokenSchema = z.object({
  refreshToken: z.string().trim().min(20, 'Refresh token is required').max(512, 'Refresh token is too long'),
});

export type RefreshTokenInput = z.infer<typeof refreshTokenSchema>;

export const logoutSchema = z.object({
  refreshToken: z.string().trim().min(1).max(512).optional(),
});

export type LogoutInput = z.infer<typeof logoutSchema>;

const nullableUrl = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? null : value),
  z.string().trim().url('Enter a valid URL').max(1000, 'URL is too long').nullable().optional(),
);

const nullableShortText = (max: number) =>
  z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? null : value),
    z.string().trim().max(max).nullable().optional(),
  );

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2, 'Name must contain at least 2 characters').max(120, 'Name is too long').optional(),
    phone: z.preprocess(
      (value) => (typeof value === 'string' && value.trim() === '' ? null : value),
      indianMobileSchema.nullable().optional(),
    ),
    avatarUrl: nullableUrl,
    bio: nullableShortText(2000),
    // Agent profile fields are accepted only for agent, manager and admin roles.
    agencyName: nullableShortText(160),
    agentTitle: nullableShortText(120),
    agentLicenseNumber: nullableShortText(80),
    agentSpecialties: z.preprocess(
      (value) => (typeof value === 'string' && value.trim() === '' ? null : value),
      z.array(z.string().trim().min(1).max(60)).max(20, 'List at most 20 specialties').nullable().optional(),
    ),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one profile field to update',
  });

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password').max(72, 'Password is too long'),
    newPassword: passwordSchema,
  })
  .refine((value) => value.currentPassword !== value.newPassword, {
    path: ['newPassword'],
    message: 'New password must be different from the current password',
  });

export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

/* -------------------------------------------------------------------------- */
/*                          OTP and password recovery                          */
/* -------------------------------------------------------------------------- */

export const otpChannelSchema = z.enum(['EMAIL', 'SMS']);
export const otpPurposeSchema = z.enum([
  'EMAIL_VERIFICATION',
  'PHONE_VERIFICATION',
  'PASSWORD_RESET',
  'LOGIN',
]);

const otpCodeSchema = z
  .string()
  .trim()
  .regex(/^\d{6}$/, 'Enter the 6-digit code');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const INDIAN_MOBILE_PATTERN = /^(?:\+91|0)?[6-9]\d{9}$/;

/** Checks that purpose, channel and identifier format agree with each other. */
function refineOtpRequest(
  value: { identifier: string; channel: 'EMAIL' | 'SMS'; purpose: string },
  ctx: z.RefinementCtx,
): void {
  if (value.purpose === 'EMAIL_VERIFICATION' && value.channel !== 'EMAIL') {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['channel'],
      message: 'Email verification requires the EMAIL channel',
    });
    return;
  }

  if (value.purpose === 'PHONE_VERIFICATION' && value.channel !== 'SMS') {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['channel'],
      message: 'Phone verification requires the SMS channel',
    });
    return;
  }

  if (value.channel === 'EMAIL' && !EMAIL_PATTERN.test(value.identifier)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['identifier'],
      message: 'Enter a valid email address',
    });
  }

  if (
    value.channel === 'SMS' &&
    !INDIAN_MOBILE_PATTERN.test(value.identifier.replace(/[\s-]/g, ''))
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['identifier'],
      message: 'Enter a valid 10-digit Indian mobile number',
    });
  }
}

/** Purposes handled by POST /auth/otp/request and /auth/otp/verify. */
export const otpRequestPurposeSchema = z.enum([
  'EMAIL_VERIFICATION',
  'PHONE_VERIFICATION',
  'LOGIN',
]);

export const otpRequestSchema = z
  .object({
    identifier: z
      .string()
      .trim()
      .min(5, 'Enter an email address or mobile number')
      .max(254, 'Identifier is too long'),
    channel: otpChannelSchema,
    purpose: otpRequestPurposeSchema,
  })
  .superRefine(refineOtpRequest);

export type OtpRequestInput = z.infer<typeof otpRequestSchema>;

export const otpVerifySchema = z
  .object({
    identifier: z
      .string()
      .trim()
      .min(5, 'Enter an email address or mobile number')
      .max(254, 'Identifier is too long'),
    channel: otpChannelSchema,
    purpose: otpRequestPurposeSchema,
    code: otpCodeSchema,
  })
  .superRefine(refineOtpRequest);

export type OtpVerifyInput = z.infer<typeof otpVerifySchema>;

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z.object({
  email: emailSchema,
  code: otpCodeSchema,
  newPassword: passwordSchema,
});

export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
