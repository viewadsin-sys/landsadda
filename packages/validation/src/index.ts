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

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2, 'Slug is too short')
  .max(220, 'Slug is too long')
  .regex(SLUG_PATTERN, 'Use lowercase letters, numbers and single hyphens only');

/** Trims text and collapses runs of whitespace. Empty text becomes undefined. */
const queryText = (max: number) =>
  z.preprocess(
    (value) => {
      if (typeof value !== 'string') return value;
      const normalized = value.trim().replace(/\s+/g, ' ');
      return normalized === '' ? undefined : normalized;
    },
    z.string().max(max, 'Search text is too long').optional(),
  );

const querySlug = (max: number) =>
  z
    .string()
    .trim()
    .toLowerCase()
    .max(max, 'Slug is too long')
    .regex(SLUG_PATTERN, 'Use a valid slug');

const slugListSchema = z.array(slugSchema).max(10, 'Select at most 10 amenities');

/** Accepts comma-separated slugs (amenities=a,b) or repeated query keys. */
const querySlugList = z.preprocess(
  (value) => {
    if (value === undefined) return undefined;
    const raw = Array.isArray(value) ? value.join(',') : String(value);
    const items = raw
      .split(',')
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean);
    return items.length === 0 ? undefined : [...new Set(items)];
  },
  slugListSchema.optional(),
);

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

/* -------------------------------------------------------------------------- */
/*                                 Properties                                 */
/* -------------------------------------------------------------------------- */

export const propertyCategorySchema = z.enum([
  'OPEN_PLOTS',
  'VILLA_PLOTS',
  'VILLAS',
  'APARTMENTS',
  'COMMERCIAL_PROPERTIES',
  'AGRICULTURAL_LAND',
]);

export const listingTypeSchema = z.enum(['SALE', 'RENT']);

export const propertyStatusSchema = z.enum([
  'DRAFT',
  'PENDING_APPROVAL',
  'APPROVED',
  'REJECTED',
  'PUBLISHED',
  'SOLD',
  'RENTED',
  'ARCHIVED',
]);

export const areaUnitSchema = z.enum(['SQ_YARD', 'SQ_FT', 'SQ_METER', 'ACRE', 'HECTARE', 'GUNTA']);

export const facingSchema = z.enum([
  'EAST',
  'WEST',
  'NORTH',
  'SOUTH',
  'NORTH_EAST',
  'NORTH_WEST',
  'SOUTH_EAST',
  'SOUTH_WEST',
]);

export const approvalTypeSchema = z.enum(['HMDA', 'DTCP', 'RERA', 'OTHER', 'NOT_SPECIFIED']);

export const propertySortSchema = z.enum([
  'newest',
  'oldest',
  'price_asc',
  'price_desc',
  'area_asc',
  'area_desc',
  'price_per_sq_yard_asc',
  'price_per_sq_yard_desc',
]);

const optionalNullable = <T extends z.ZodTypeAny>(schema: T) =>
  z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? null : value),
    schema.nullable().optional(),
  );

const propertySpecificationSchema = z.object({
  name: z.string().trim().min(1, 'Specification name is required').max(120),
  value: z.string().trim().min(1, 'Specification value is required').max(500),
  sortOrder: z.coerce.number().int().min(0).max(999).optional(),
});

export type PropertySpecificationInput = z.infer<typeof propertySpecificationSchema>;

const propertySpecificationsSchema = z
  .array(propertySpecificationSchema)
  .max(50, 'Add at most 50 specifications')
  .refine(
    (items) => new Set(items.map((item) => item.name.toLowerCase())).size === items.length,
    'Specification names must be unique',
  );

const latitudeSchema = z.coerce.number().min(-90, 'Latitude must be between -90 and 90').max(90, 'Latitude must be between -90 and 90');
const longitudeSchema = z.coerce.number().min(-180, 'Longitude must be between -180 and 180').max(180, 'Longitude must be between -180 and 180');
const positivePriceSchema = z.coerce.number().positive('Price must be greater than zero').max(999_999_999_999, 'Price is too large');
const positiveAreaSchema = z.coerce.number().positive('Area must be greater than zero').max(999_999_999, 'Area is too large');

const propertyFields = {
  title: z.string().trim().min(5, 'Title must contain at least 5 characters').max(200, 'Title is too long'),
  description: z.string().trim().min(20, 'Description must contain at least 20 characters').max(50_000, 'Description is too long'),
  propertyTypeId: uuidSchema,
  listingType: listingTypeSchema,
  price: positivePriceSchema,
  pricePerSqYard: z.coerce.number().positive('Price per unit must be greater than zero').max(999_999_999_999).optional(),
  area: positiveAreaSchema,
  areaUnit: areaUnitSchema,
  locationId: uuidSchema,
  address: z.string().trim().min(5, 'Address must contain at least 5 characters').max(500, 'Address is too long'),
  latitude: latitudeSchema.optional(),
  longitude: longitudeSchema.optional(),
  facing: facingSchema.optional(),
  approvalType: approvalTypeSchema.optional(),
  reraNumber: optionalText(z.string().trim().max(100, 'RERA number is too long')),
  developerId: optionalText(uuidSchema),
  videoUrl: optionalText(z.string().trim().url('Enter a valid URL').max(500, 'URL is too long')),
  seoTitle: optionalText(z.string().trim().max(200, 'SEO title is too long')),
  seoDescription: optionalText(z.string().trim().max(500, 'SEO description is too long')),
  amenityIds: z.array(uuidSchema).max(50, 'Select at most 50 amenities').optional(),
  specifications: propertySpecificationsSchema.optional(),
};

export const createPropertySchema = z
  .object(propertyFields)
  .refine(
    (value) => (value.latitude === undefined) === (value.longitude === undefined),
    { path: ['longitude'], message: 'Provide both latitude and longitude' },
  );

export type CreatePropertyInput = z.infer<typeof createPropertySchema>;

export const updatePropertySchema = z
  .object({
    title: propertyFields.title.optional(),
    description: propertyFields.description.optional(),
    propertyTypeId: propertyFields.propertyTypeId.optional(),
    listingType: propertyFields.listingType.optional(),
    price: propertyFields.price.optional(),
    pricePerSqYard: optionalNullable(z.coerce.number().positive('Price per unit must be greater than zero').max(999_999_999_999)),
    area: propertyFields.area.optional(),
    areaUnit: propertyFields.areaUnit.optional(),
    locationId: propertyFields.locationId.optional(),
    address: propertyFields.address.optional(),
    latitude: optionalNullable(latitudeSchema),
    longitude: optionalNullable(longitudeSchema),
    facing: optionalNullable(facingSchema),
    approvalType: approvalTypeSchema.optional(),
    reraNumber: optionalNullable(z.string().trim().max(100, 'RERA number is too long')),
    developerId: optionalNullable(uuidSchema),
    videoUrl: optionalNullable(z.string().trim().url('Enter a valid URL').max(500, 'URL is too long')),
    isFeatured: z.boolean().optional(),
    seoTitle: optionalNullable(z.string().trim().max(200, 'SEO title is too long')),
    seoDescription: optionalNullable(z.string().trim().max(500, 'SEO description is too long')),
    amenityIds: z.array(uuidSchema).max(50, 'Select at most 50 amenities').optional(),
    specifications: propertySpecificationsSchema.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one property field to update',
  })
  .superRefine((value, ctx) => {
    const hasLatitude = value.latitude !== undefined;
    const hasLongitude = value.longitude !== undefined;

    if (hasLatitude !== hasLongitude) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['longitude'],
        message: 'Provide both latitude and longitude',
      });
      return;
    }

    if (hasLatitude && hasLongitude) {
      const latitudeEmpty = value.latitude === null;
      const longitudeEmpty = value.longitude === null;

      if (latitudeEmpty !== longitudeEmpty) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['longitude'],
          message: 'Set both latitude and longitude to null to clear them',
        });
      }
    }
  });

export type UpdatePropertyInput = z.infer<typeof updatePropertySchema>;

const booleanQuery = z.preprocess((value) => {
  if (value === 'true' || value === true) return true;
  if (value === 'false' || value === false) return false;
  return value;
}, z.boolean());

export const propertyListQuerySchema = z
  .object({
    q: queryText(120),
    category: propertyCategorySchema.optional(),
    listingType: listingTypeSchema.optional(),
    propertyTypeId: uuidSchema.optional(),
    /** Property type slug, for example "open-plots". */
    type: querySlug(140).optional(),
    locationId: uuidSchema.optional(),
    /** Location slug. Also matches child locations. */
    location: querySlug(180).optional(),
    /** Developer slug. */
    developer: querySlug(200).optional(),
    /** Comma-separated amenity slugs. A property must have all of them. */
    amenities: querySlugList,
    minPrice: z.coerce.number().min(0).optional(),
    maxPrice: z.coerce.number().min(0).optional(),
    minArea: z.coerce.number().min(0).optional(),
    maxArea: z.coerce.number().min(0).optional(),
    facing: facingSchema.optional(),
    approvalType: approvalTypeSchema.optional(),
    featured: booleanQuery.optional(),
    sort: propertySortSchema.default('newest'),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(48).default(12),
  })
  .superRefine((value, ctx) => {
    if (value.minPrice !== undefined && value.maxPrice !== undefined && value.minPrice > value.maxPrice) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['maxPrice'], message: 'maxPrice must be greater than or equal to minPrice' });
    }
    if (value.minArea !== undefined && value.maxArea !== undefined && value.minArea > value.maxArea) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['maxArea'], message: 'maxArea must be greater than or equal to minArea' });
    }
    if (value.propertyTypeId && value.type) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['type'], message: 'Use either propertyTypeId or type, not both' });
    }
    if (value.locationId && value.location) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['location'], message: 'Use either locationId or location, not both' });
    }
  });

export type PropertyListQuery = z.infer<typeof propertyListQuerySchema>;

export const propertyLimitQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(24).default(6),
});

export type PropertyLimitQuery = z.infer<typeof propertyLimitQuerySchema>;

export const rejectPropertySchema = z.object({
  reason: z.string().trim().min(3, 'Enter a rejection reason').max(500, 'Reason is too long'),
});

export type RejectPropertyInput = z.infer<typeof rejectPropertySchema>;

export const propertyStatusActionSchema = z.object({
  status: z.enum(['SOLD', 'RENTED', 'ARCHIVED']),
});

export type PropertyStatusActionInput = z.infer<typeof propertyStatusActionSchema>;

export const assignPropertySchema = z.object({
  agentId: uuidSchema.nullable(),
});

export type AssignPropertyInput = z.infer<typeof assignPropertySchema>;

/* -------------------------------------------------------------------------- */
/*                         Property media uploads                              */
/* -------------------------------------------------------------------------- */

/** Multipart form fields arrive as strings. */
const multipartBoolean = z.preprocess((value) => {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (['true', '1', 'yes'].includes(normalized)) return true;
    if (['false', '0', 'no', ''].includes(normalized)) return false;
  }
  return value;
}, z.boolean());

const optionalMultipartText = (max: number, message: string) =>
  z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    z.string().trim().max(max, message).optional(),
  );

const optionalMultipartSortOrder = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.coerce.number().int().min(0).max(9999).optional(),
);

export const documentTypeSchema = z.enum([
  'BROCHURE',
  'APPROVAL_CERTIFICATE',
  'LAYOUT_PLAN',
  'FLOOR_PLAN',
  'LEGAL_DOCUMENT',
  'OTHER',
]);

export const uploadImageFieldsSchema = z.object({
  altText: optionalMultipartText(255, 'Alt text is too long'),
  caption: optionalMultipartText(255, 'Caption is too long'),
  isPrimary: multipartBoolean.optional(),
  sortOrder: optionalMultipartSortOrder,
});

export type UploadImageFieldsInput = z.infer<typeof uploadImageFieldsSchema>;

export const uploadDocumentFieldsSchema = z.object({
  title: z
    .string({ required_error: 'Enter a document title' })
    .trim()
    .min(2, 'Title must contain at least 2 characters')
    .max(200, 'Title is too long'),
  type: documentTypeSchema.default('OTHER'),
  isPublic: multipartBoolean.default(false),
  sortOrder: optionalMultipartSortOrder,
});

export type UploadDocumentFieldsInput = z.infer<typeof uploadDocumentFieldsSchema>;

/* -------------------------------------------------------------------------- */
/*                       Favorites and saved searches                         */
/* -------------------------------------------------------------------------- */

export const addFavoriteSchema = z.object({
  propertyId: uuidSchema,
});

export type AddFavoriteInput = z.infer<typeof addFavoriteSchema>;

export const favoriteListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(48).default(12),
});

export type FavoriteListQuery = z.infer<typeof favoriteListQuerySchema>;

/** Validated filter set stored with a saved search and reused to run it. */
export const savedSearchFiltersSchema = z
  .object({
    q: z.string().trim().min(1, 'Search text cannot be empty').max(120, 'Search text is too long').optional(),
    category: propertyCategorySchema.optional(),
    listingType: listingTypeSchema.optional(),
    propertyTypeId: uuidSchema.optional(),
    type: querySlug(140).optional(),
    locationId: uuidSchema.optional(),
    location: querySlug(180).optional(),
    developer: querySlug(200).optional(),
    amenities: slugListSchema.optional(),
    minPrice: z.number().min(0, 'Minimum price cannot be negative').optional(),
    maxPrice: z.number().min(0, 'Maximum price cannot be negative').optional(),
    minArea: z.number().min(0, 'Minimum area cannot be negative').optional(),
    maxArea: z.number().min(0, 'Maximum area cannot be negative').optional(),
    facing: facingSchema.optional(),
    approvalType: approvalTypeSchema.optional(),
    featured: z.boolean().optional(),
    sort: propertySortSchema.optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.minPrice !== undefined && value.maxPrice !== undefined && value.minPrice > value.maxPrice) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['maxPrice'],
        message: 'maxPrice must be greater than or equal to minPrice',
      });
    }
    if (value.minArea !== undefined && value.maxArea !== undefined && value.minArea > value.maxArea) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['maxArea'],
        message: 'maxArea must be greater than or equal to minArea',
      });
    }
    if (value.propertyTypeId && value.type) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['type'],
        message: 'Use either propertyTypeId or type, not both',
      });
    }
    if (value.locationId && value.location) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['location'],
        message: 'Use either locationId or location, not both',
      });
    }
  });

export type SavedSearchFiltersInput = z.infer<typeof savedSearchFiltersSchema>;

export const createSavedSearchSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Name must contain at least 2 characters')
    .max(160, 'Name is too long'),
  filters: savedSearchFiltersSchema,
  alertEnabled: z.boolean().optional().default(false),
});

export type CreateSavedSearchInput = z.infer<typeof createSavedSearchSchema>;

export const updateSavedSearchSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Name must contain at least 2 characters')
      .max(160, 'Name is too long')
      .optional(),
    filters: savedSearchFiltersSchema.optional(),
    alertEnabled: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one saved search field to update',
  });

export type UpdateSavedSearchInput = z.infer<typeof updateSavedSearchSchema>;

export const savedSearchListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export type SavedSearchListQuery = z.infer<typeof savedSearchListQuerySchema>;

export const savedSearchResultsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(48).default(12),
});

export type SavedSearchResultsQuery = z.infer<typeof savedSearchResultsQuerySchema>;

/* -------------------------------------------------------------------------- */
/*                                 Locations                                  */
/* -------------------------------------------------------------------------- */

export const locationTypeSchema = z.enum([
  'COUNTRY',
  'STATE',
  'DISTRICT',
  'CITY',
  'MANDAL',
  'LOCALITY',
  'VILLAGE',
  'NEIGHBORHOOD',
]);

export const locationSlugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2, 'Slug is too short')
  .max(180, 'Slug is too long')
  .regex(SLUG_PATTERN, 'Use lowercase letters, numbers and single hyphens only');

export const locationListQuerySchema = z
  .object({
    type: locationTypeSchema.optional(),
    parentId: uuidSchema.optional(),
    /** Parent location slug. */
    parent: querySlug(180).optional(),
    featured: booleanQuery.optional(),
    q: queryText(120),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(50),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.parentId && value.parent) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['parent'],
        message: 'Use either parentId or parent, not both',
      });
    }
  });

export type LocationListQuery = z.infer<typeof locationListQuerySchema>;

export const locationLimitQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(24).default(8),
});

export type LocationLimitQuery = z.infer<typeof locationLimitQuerySchema>;

const locationFields = {
  name: z.string().trim().min(2, 'Name must contain at least 2 characters').max(160, 'Name is too long'),
  slug: locationSlugSchema.optional(),
  type: locationTypeSchema,
  parentId: optionalNullable(uuidSchema),
  description: optionalNullable(z.string().trim().max(10_000, 'Description is too long')),
  featuredImageUrl: optionalNullable(
    z.string().trim().url('Enter a valid URL').max(1000, 'URL is too long'),
  ),
  latitude: latitudeSchema.optional(),
  longitude: longitudeSchema.optional(),
  isFeatured: z.boolean().optional(),
  isActive: z.boolean().optional(),
  seoTitle: optionalNullable(z.string().trim().max(200, 'SEO title is too long')),
  seoDescription: optionalNullable(z.string().trim().max(500, 'SEO description is too long')),
};

export const createLocationSchema = z
  .object(locationFields)
  .refine(
    (value) => (value.latitude === undefined) === (value.longitude === undefined),
    { path: ['longitude'], message: 'Provide both latitude and longitude' },
  );

export type CreateLocationInput = z.infer<typeof createLocationSchema>;

export const updateLocationSchema = z
  .object({
    name: locationFields.name.optional(),
    slug: locationSlugSchema.optional(),
    type: locationTypeSchema.optional(),
    parentId: optionalNullable(uuidSchema),
    description: optionalNullable(z.string().trim().max(10_000, 'Description is too long')),
    featuredImageUrl: optionalNullable(
      z.string().trim().url('Enter a valid URL').max(1000, 'URL is too long'),
    ),
    latitude: optionalNullable(latitudeSchema),
    longitude: optionalNullable(longitudeSchema),
    isFeatured: z.boolean().optional(),
    isActive: z.boolean().optional(),
    seoTitle: optionalNullable(z.string().trim().max(200, 'SEO title is too long')),
    seoDescription: optionalNullable(z.string().trim().max(500, 'SEO description is too long')),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one location field to update',
  })
  .superRefine((value, ctx) => {
    const hasLatitude = value.latitude !== undefined;
    const hasLongitude = value.longitude !== undefined;

    if (hasLatitude !== hasLongitude) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['longitude'],
        message: 'Provide both latitude and longitude',
      });
      return;
    }

    if (hasLatitude && hasLongitude && (value.latitude === null) !== (value.longitude === null)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['longitude'],
        message: 'Set both latitude and longitude to null to clear them',
      });
    }
  });

export type UpdateLocationInput = z.infer<typeof updateLocationSchema>;

/* -------------------------------------------------------------------------- */
/*                                Developers                                  */
/* -------------------------------------------------------------------------- */

export const developerSlugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2, 'Slug is too short')
  .max(200, 'Slug is too long')
  .regex(SLUG_PATTERN, 'Use lowercase letters, numbers and single hyphens only');

export const developerListQuerySchema = z.object({
  q: queryText(120),
  featured: booleanQuery.optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(48).default(12),
});

export type DeveloperListQuery = z.infer<typeof developerListQuerySchema>;

const developerFields = {
  name: z.string().trim().min(2, 'Name must contain at least 2 characters').max(180, 'Name is too long'),
  slug: developerSlugSchema.optional(),
  description: optionalNullable(z.string().trim().max(10_000, 'Description is too long')),
  logoUrl: optionalNullable(z.string().trim().url('Enter a valid URL').max(1000, 'URL is too long')),
  coverImageUrl: optionalNullable(
    z.string().trim().url('Enter a valid URL').max(1000, 'URL is too long'),
  ),
  websiteUrl: optionalNullable(
    z.string().trim().url('Enter a valid URL').max(500, 'URL is too long'),
  ),
  email: optionalNullable(emailSchema),
  phone: optionalNullable(indianMobileSchema),
  foundedYear: optionalNullable(
    z.coerce.number().int('Founded year must be a whole number').min(1800, 'Enter a valid founded year').max(2100, 'Enter a valid founded year'),
  ),
  headquarters: optionalNullable(z.string().trim().max(200, 'Headquarters is too long')),
  isFeatured: z.boolean().optional(),
  isActive: z.boolean().optional(),
  seoTitle: optionalNullable(z.string().trim().max(200, 'SEO title is too long')),
  seoDescription: optionalNullable(z.string().trim().max(500, 'SEO description is too long')),
};

export const createDeveloperSchema = z.object(developerFields);

export type CreateDeveloperInput = z.infer<typeof createDeveloperSchema>;

export const updateDeveloperSchema = z
  .object({
    name: developerFields.name.optional(),
    slug: developerSlugSchema.optional(),
    description: optionalNullable(z.string().trim().max(10_000, 'Description is too long')),
    logoUrl: optionalNullable(z.string().trim().url('Enter a valid URL').max(1000, 'URL is too long')),
    coverImageUrl: optionalNullable(
      z.string().trim().url('Enter a valid URL').max(1000, 'URL is too long'),
    ),
    websiteUrl: optionalNullable(
      z.string().trim().url('Enter a valid URL').max(500, 'URL is too long'),
    ),
    email: optionalNullable(emailSchema),
    phone: optionalNullable(indianMobileSchema),
    foundedYear: optionalNullable(
      z.coerce.number().int('Founded year must be a whole number').min(1800, 'Enter a valid founded year').max(2100, 'Enter a valid founded year'),
    ),
    headquarters: optionalNullable(z.string().trim().max(200, 'Headquarters is too long')),
    isFeatured: z.boolean().optional(),
    isActive: z.boolean().optional(),
    seoTitle: optionalNullable(z.string().trim().max(200, 'SEO title is too long')),
    seoDescription: optionalNullable(z.string().trim().max(500, 'SEO description is too long')),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one developer field to update',
  });

export type UpdateDeveloperInput = z.infer<typeof updateDeveloperSchema>;

/* -------------------------------------------------------------------------- */
/*                          Search and autocomplete                           */
/* -------------------------------------------------------------------------- */

export const searchAutocompleteQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .min(2, 'Enter at least 2 characters to search')
    .max(120, 'Search text is too long'),
  limit: z.coerce.number().int().min(1).max(10).default(5),
});

export type SearchAutocompleteQuery = z.infer<typeof searchAutocompleteQuerySchema>;

/**
 * Shareable property search parameters. The same parameter names work on
 * `GET /api/v1/properties` and can be stored as a saved search.
 */
export const propertySearchParamsSchema = z
  .object({
    q: z.string().trim().min(1, 'Search text cannot be empty').max(120, 'Search text is too long').optional(),
    category: propertyCategorySchema.optional(),
    listingType: listingTypeSchema.optional(),
    propertyTypeId: uuidSchema.optional(),
    type: querySlug(140).optional(),
    locationId: uuidSchema.optional(),
    location: querySlug(180).optional(),
    developer: querySlug(200).optional(),
    amenities: slugListSchema.optional(),
    minPrice: z.number().min(0, 'Minimum price cannot be negative').optional(),
    maxPrice: z.number().min(0, 'Maximum price cannot be negative').optional(),
    minArea: z.number().min(0, 'Minimum area cannot be negative').optional(),
    maxArea: z.number().min(0, 'Maximum area cannot be negative').optional(),
    facing: facingSchema.optional(),
    approvalType: approvalTypeSchema.optional(),
    featured: z.boolean().optional(),
    sort: propertySortSchema.optional(),
    page: z.number().int().min(1).optional(),
    limit: z.number().int().min(1).max(48).optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.minPrice !== undefined && value.maxPrice !== undefined && value.minPrice > value.maxPrice) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['maxPrice'],
        message: 'maxPrice must be greater than or equal to minPrice',
      });
    }
    if (value.minArea !== undefined && value.maxArea !== undefined && value.minArea > value.maxArea) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['maxArea'],
        message: 'maxArea must be greater than or equal to minArea',
      });
    }
    if (value.propertyTypeId && value.type) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['type'],
        message: 'Use either propertyTypeId or type, not both',
      });
    }
    if (value.locationId && value.location) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['location'],
        message: 'Use either locationId or location, not both',
      });
    }
  });

export type PropertySearchParams = z.infer<typeof propertySearchParamsSchema>;

const SEARCH_PARAM_ORDER = [
  'q',
  'category',
  'listingType',
  'type',
  'propertyTypeId',
  'location',
  'locationId',
  'developer',
  'amenities',
  'minPrice',
  'maxPrice',
  'minArea',
  'maxArea',
  'facing',
  'approvalType',
  'featured',
  'sort',
  'page',
  'limit',
] as const;

/**
 * Builds a stable query string for a shareable property search URL. Defaults
 * (sort=newest, page=1, limit=12) are left out so equal searches have one URL.
 */
export function serializePropertySearchQuery(input: PropertySearchParams): string {
  const value = propertySearchParamsSchema.parse(input);
  const parts: string[] = [];

  const add = (key: string, raw: string | number | boolean | undefined): void => {
    if (raw === undefined || raw === '') return;
    parts.push(`${key}=${encodeURIComponent(String(raw))}`);
  };

  for (const key of SEARCH_PARAM_ORDER) {
    if (key === 'amenities') {
      const amenities = value.amenities ?? [];
      if (amenities.length > 0) {
        parts.push(`amenities=${amenities.map((slug) => encodeURIComponent(slug)).join(',')}`);
      }
      continue;
    }

    if (key === 'sort' && (value.sort === undefined || value.sort === 'newest')) continue;
    if (key === 'page' && (value.page === undefined || value.page === 1)) continue;
    if (key === 'limit' && (value.limit === undefined || value.limit === 12)) continue;

    add(key, value[key]);
  }

  return parts.join('&');
}

/* -------------------------------------------------------------------------- */
/*                      Enquiries, leads, views and alerts                    */
/* -------------------------------------------------------------------------- */

export const enquirySourceSchema = z.enum([
  'PROPERTY_PAGE',
  'CONTACT_PAGE',
  'HOMEPAGE_CTA',
  'WHATSAPP',
  'PHONE',
  'WALK_IN',
  'REFERRAL',
  'OTHER',
]);

export const enquiryStatusSchema = z.enum([
  'NEW',
  'CONTACTED',
  'FOLLOW_UP',
  'INTERESTED',
  'CONVERTED',
  'CLOSED',
]);

export const leadStatusSchema = z.enum([
  'NEW',
  'CONTACTED',
  'FOLLOW_UP',
  'INTERESTED',
  'CONVERTED',
  'CLOSED',
]);

export const leadPrioritySchema = z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']);

/** Activity types that staff may add by hand. STATUS_CHANGE and ASSIGNMENT are system generated. */
export const activityTypeSchema = z.enum([
  'NOTE',
  'CALL',
  'EMAIL',
  'WHATSAPP',
  'MEETING',
  'SITE_VISIT',
  'FOLLOW_UP',
]);

export const createEnquirySchema = z.object({
  name: z.string().trim().min(2, 'Name must contain at least 2 characters').max(120, 'Name is too long'),
  phone: indianMobileSchema,
  email: emailSchema,
  message: z
    .string()
    .trim()
    .min(10, 'Message must contain at least 10 characters')
    .max(2000, 'Message is too long'),
  propertyId: optionalText(uuidSchema),
  propertyReference: optionalText(z.string().trim().max(120, 'Property reference is too long')),
  source: enquirySourceSchema.default('PROPERTY_PAGE'),
  /** Honeypot field. Real visitors leave it empty. */
  website: z.string().max(200, 'Spam field is too long').optional(),
});

export type CreateEnquiryInput = z.infer<typeof createEnquirySchema>;

export const enquiryListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

export type EnquiryListQuery = z.infer<typeof enquiryListQuerySchema>;

const optionalQueryDate = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.coerce.date().optional(),
);

export const adminEnquiryListQuerySchema = z
  .object({
    q: queryText(120),
    status: enquiryStatusSchema.optional(),
    source: enquirySourceSchema.optional(),
    propertyId: uuidSchema.optional(),
    from: optionalQueryDate,
    to: optionalQueryDate,
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .superRefine((value, ctx) => {
    if (value.from && value.to && value.from > value.to) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['to'],
        message: 'to must be on or after from',
      });
    }
  });

export type AdminEnquiryListQuery = z.infer<typeof adminEnquiryListQuerySchema>;

export const assignLeadSchema = z.object({
  /** Null removes the current agent. */
  agentId: uuidSchema.nullable(),
  priority: leadPrioritySchema.optional(),
});

export type AssignLeadInput = z.infer<typeof assignLeadSchema>;

export const updateLeadStatusSchema = z.object({
  status: leadStatusSchema,
  note: optionalText(z.string().trim().max(1000, 'Note is too long')),
});

export type UpdateLeadStatusInput = z.infer<typeof updateLeadStatusSchema>;

export const createLeadActivitySchema = z
  .object({
    type: activityTypeSchema,
    note: optionalText(z.string().trim().max(2000, 'Note is too long')),
    dueAt: optionalNullable(z.coerce.date()),
    completedAt: optionalNullable(z.coerce.date()),
  })
  .superRefine((value, ctx) => {
    if (value.note === undefined && value.dueAt === undefined && value.completedAt === undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['note'],
        message: 'Add a note, a due date or a completion time',
      });
      return;
    }

    if (value.type === 'NOTE' && value.note === undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['note'],
        message: 'A note activity needs a note',
      });
    }

    if (value.type === 'FOLLOW_UP' && value.dueAt === undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['dueAt'],
        message: 'A follow-up needs a due date',
      });
    }
  });

export type CreateLeadActivityInput = z.infer<typeof createLeadActivitySchema>;

const leadListBase = {
  q: queryText(120),
  status: leadStatusSchema.optional(),
  priority: leadPrioritySchema.optional(),
  propertyId: uuidSchema.optional(),
  from: optionalQueryDate,
  to: optionalQueryDate,
};

function refineLeadDateRange(
  value: { from?: Date; to?: Date },
  ctx: z.RefinementCtx,
): void {
  if (value.from && value.to && value.from > value.to) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['to'],
      message: 'to must be on or after from',
    });
  }
}

export const adminLeadListQuerySchema = z
  .object({
    ...leadListBase,
    assignedAgentId: uuidSchema.optional(),
    unassigned: booleanQuery.optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .superRefine((value, ctx) => {
    refineLeadDateRange(value, ctx);

    if (value.assignedAgentId && value.unassigned) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['unassigned'],
        message: 'Use assignedAgentId or unassigned, not both',
      });
    }
  });

export type AdminLeadListQuery = z.infer<typeof adminLeadListQuerySchema>;

export const agentLeadListQuerySchema = z
  .object({
    ...leadListBase,
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .superRefine(refineLeadDateRange);

export type AgentLeadListQuery = z.infer<typeof agentLeadListQuerySchema>;

export const propertyViewSchema = z.object({
  visitorId: optionalText(
    z
      .string()
      .trim()
      .min(8, 'Visitor id must contain at least 8 characters')
      .max(64, 'Visitor id is too long')
      .regex(/^[A-Za-z0-9._-]+$/, 'Visitor id has an invalid format'),
  ),
  referrer: optionalText(z.string().trim().url('Enter a valid referrer URL').max(1000, 'Referrer is too long')),
});

export type PropertyViewInput = z.infer<typeof propertyViewSchema>;

export const recentlyViewedQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(24).default(12),
});

export type RecentlyViewedQuery = z.infer<typeof recentlyViewedQuerySchema>;

export const notificationListQuerySchema = z.object({
  unreadOnly: booleanQuery.optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export type NotificationListQuery = z.infer<typeof notificationListQuerySchema>;
