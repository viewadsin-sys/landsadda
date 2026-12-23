import { Prisma, type PrismaClient } from '@prisma/client';
import { AppError } from '../../utils/app-error';
import type {
  AssignableUser,
  CreatePropertyData,
  PropertyRecord,
  PropertyRepository,
  PropertyUpdateData,
} from './properties.types';

export const PROPERTY_INCLUDE = {
  propertyType: { select: { id: true, name: true, slug: true } },
  location: { select: { id: true, name: true, slug: true } },
  developer: { select: { id: true, name: true, slug: true } },
  createdBy: { select: { id: true, name: true } },
  assignedAgent: { select: { id: true, name: true } },
  images: { orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }] },
  specifications: { orderBy: { sortOrder: 'asc' } },
  amenities: { include: { amenity: true } },
} satisfies Prisma.PropertyInclude;

type PropertyWithRelations = Prisma.PropertyGetPayload<{ include: typeof PROPERTY_INCLUDE }>;

export function toPropertyRecord(property: PropertyWithRelations): PropertyRecord {
  return {
    id: property.id,
    title: property.title,
    slug: property.slug,
    description: property.description,
    propertyTypeId: property.propertyTypeId,
    category: property.category,
    listingType: property.listingType,
    price: Number(property.price),
    pricePerSqYard: property.pricePerSqYard === null ? null : Number(property.pricePerSqYard),
    area: Number(property.area),
    areaUnit: property.areaUnit,
    locationId: property.locationId,
    address: property.address,
    latitude: property.latitude === null ? null : Number(property.latitude),
    longitude: property.longitude === null ? null : Number(property.longitude),
    facing: property.facing,
    approvalType: property.approvalType,
    reraNumber: property.reraNumber,
    developerId: property.developerId,
    videoUrl: property.videoUrl,
    isFeatured: property.isFeatured,
    seoTitle: property.seoTitle,
    seoDescription: property.seoDescription,
    status: property.status,
    rejectionReason: property.rejectionReason,
    submittedAt: property.submittedAt,
    approvedAt: property.approvedAt,
    rejectedAt: property.rejectedAt,
    publishedAt: property.publishedAt,
    soldOrRentedAt: property.soldOrRentedAt,
    createdById: property.createdById,
    assignedAgentId: property.assignedAgentId,
    deletedAt: property.deletedAt,
    createdAt: property.createdAt,
    updatedAt: property.updatedAt,
    propertyType: property.propertyType,
    location: property.location,
    developer: property.developer,
    createdBy: property.createdBy,
    assignedAgent: property.assignedAgent,
    images: property.images.map((image) => ({
      id: image.id,
      url: image.url,
      cloudinaryPublicId: image.cloudinaryPublicId,
      altText: image.altText,
      caption: image.caption,
      width: image.width,
      height: image.height,
      isPrimary: image.isPrimary,
      sortOrder: image.sortOrder,
    })),
    specifications: property.specifications.map((spec) => ({
      id: spec.id,
      name: spec.name,
      value: spec.value,
      sortOrder: spec.sortOrder,
    })),
    amenities: property.amenities.map((item) => ({
      id: item.amenity.id,
      name: item.amenity.name,
      slug: item.amenity.slug,
      icon: item.amenity.icon,
    })),
  };
}

/** Prisma-backed property repository. MySQL does not support `mode: 'insensitive'`. */
export function createPrismaPropertyRepository(prisma: PrismaClient): PropertyRepository {
  return {
    async createProperty(input: CreatePropertyData) {
      return prisma.$transaction(async (tx) => {
        const type = await tx.propertyType.findFirst({
          where: { id: input.propertyTypeId, isActive: true },
        });

        if (!type) {
          throw new AppError(400, 'INVALID_PROPERTY_TYPE', 'The selected property type does not exist.');
        }

        const location = await tx.location.findFirst({
          where: { id: input.locationId, isActive: true, deletedAt: null },
        });

        if (!location) {
          throw new AppError(400, 'INVALID_LOCATION', 'The selected location does not exist or is not active.');
        }

        if (input.developerId) {
          const developer = await tx.developer.findFirst({
            where: { id: input.developerId, deletedAt: null },
          });

          if (!developer) {
            throw new AppError(400, 'INVALID_DEVELOPER', 'The selected developer does not exist.');
          }
        }

        if (input.amenityIds.length > 0) {
          const amenityCount = await tx.amenity.count({
            where: { id: { in: input.amenityIds }, isActive: true },
          });

          if (amenityCount !== input.amenityIds.length) {
            throw new AppError(400, 'INVALID_AMENITY', 'One or more selected amenities do not exist.');
          }
        }

        const property = await tx.property.create({
          data: {
            title: input.title,
            slug: input.slug,
            description: input.description,
            propertyTypeId: type.id,
            category: type.category,
            listingType: input.listingType,
            price: input.price,
            pricePerSqYard: input.pricePerSqYard,
            area: input.area,
            areaUnit: input.areaUnit,
            locationId: location.id,
            address: input.address,
            latitude: input.latitude,
            longitude: input.longitude,
            facing: input.facing,
            approvalType: input.approvalType,
            reraNumber: input.reraNumber,
            developerId: input.developerId,
            videoUrl: input.videoUrl,
            isFeatured: input.isFeatured,
            seoTitle: input.seoTitle,
            seoDescription: input.seoDescription,
            createdById: input.createdById,
            amenities: {
              create: input.amenityIds.map((amenityId) => ({ amenityId })),
            },
            specifications: {
              create: input.specifications.map((spec) => ({
                name: spec.name,
                value: spec.value,
                sortOrder: spec.sortOrder,
              })),
            },
          },
          include: PROPERTY_INCLUDE,
        });

        return toPropertyRecord(property);
      });
    },

    async findPropertyById(id: string) {
      const property = await prisma.property.findFirst({
        where: { id, deletedAt: null },
        include: PROPERTY_INCLUDE,
      });

      return property ? toPropertyRecord(property) : null;
    },

    async findPropertyBySlug(slug: string) {
      const property = await prisma.property.findFirst({
        where: { slug, deletedAt: null },
        include: PROPERTY_INCLUDE,
      });

      return property ? toPropertyRecord(property) : null;
    },

    async slugExists(slug: string) {
      const property = await prisma.property.findUnique({
        where: { slug },
        select: { id: true },
      });

      return property !== null;
    },

    async listProperties(filters) {
      const where: Prisma.PropertyWhereInput = { deletedAt: null };

      if (filters.status) where.status = filters.status;
      if (filters.category) where.category = filters.category;
      if (filters.listingType) where.listingType = filters.listingType;
      if (filters.propertyTypeId) where.propertyTypeId = filters.propertyTypeId;
      if (filters.locationId) where.locationId = filters.locationId;
      if (filters.facing) where.facing = filters.facing;
      if (filters.approvalType) where.approvalType = filters.approvalType;
      if (filters.featured !== undefined) where.isFeatured = filters.featured;

      if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
        where.price = {
          ...(filters.minPrice !== undefined ? { gte: filters.minPrice } : {}),
          ...(filters.maxPrice !== undefined ? { lte: filters.maxPrice } : {}),
        };
      }

      if (filters.minArea !== undefined || filters.maxArea !== undefined) {
        where.area = {
          ...(filters.minArea !== undefined ? { gte: filters.minArea } : {}),
          ...(filters.maxArea !== undefined ? { lte: filters.maxArea } : {}),
        };
      }

      if (filters.q) {
        where.OR = [
          { title: { contains: filters.q } },
          { address: { contains: filters.q } },
          { description: { contains: filters.q } },
          { location: { name: { contains: filters.q } } },
        ];
      }

      const orderBy: Prisma.PropertyOrderByWithRelationInput =
        filters.sort === 'price_asc'
          ? { price: 'asc' }
          : filters.sort === 'price_desc'
            ? { price: 'desc' }
            : filters.sort === 'area_asc'
              ? { area: 'asc' }
              : filters.sort === 'area_desc'
                ? { area: 'desc' }
                : { createdAt: 'desc' };

      const [total, properties] = await prisma.$transaction([
        prisma.property.count({ where }),
        prisma.property.findMany({
          where,
          include: PROPERTY_INCLUDE,
          orderBy: [orderBy, { createdAt: 'desc' }],
          skip: (filters.page - 1) * filters.limit,
          take: filters.limit,
        }),
      ]);

      return {
        items: properties.map(toPropertyRecord),
        total,
        page: filters.page,
        limit: filters.limit,
      };
    },

    async updateProperty(id: string, data: PropertyUpdateData) {
      return prisma.$transaction(async (tx) => {
        const existing = await tx.property.findFirst({ where: { id, deletedAt: null } });

        if (!existing) {
          throw new AppError(404, 'PROPERTY_NOT_FOUND', 'Property was not found.');
        }

        const update: Prisma.PropertyUpdateInput = {};

        if (data.title !== undefined) update.title = data.title;
        if (data.description !== undefined) update.description = data.description;
        if (data.listingType !== undefined) update.listingType = data.listingType;
        if (data.price !== undefined) update.price = data.price;
        if (data.pricePerSqYard !== undefined) update.pricePerSqYard = data.pricePerSqYard;
        if (data.area !== undefined) update.area = data.area;
        if (data.areaUnit !== undefined) update.areaUnit = data.areaUnit;
        if (data.address !== undefined) update.address = data.address;
        if (data.latitude !== undefined) update.latitude = data.latitude;
        if (data.longitude !== undefined) update.longitude = data.longitude;
        if (data.facing !== undefined) update.facing = data.facing;
        if (data.approvalType !== undefined) update.approvalType = data.approvalType;
        if (data.reraNumber !== undefined) update.reraNumber = data.reraNumber;
        if (data.videoUrl !== undefined) update.videoUrl = data.videoUrl;
        if (data.isFeatured !== undefined) update.isFeatured = data.isFeatured;
        if (data.seoTitle !== undefined) update.seoTitle = data.seoTitle;
        if (data.seoDescription !== undefined) update.seoDescription = data.seoDescription;
        if (data.status !== undefined) update.status = data.status;
        if (data.rejectionReason !== undefined) update.rejectionReason = data.rejectionReason;
        if (data.submittedAt !== undefined) update.submittedAt = data.submittedAt;
        if (data.approvedAt !== undefined) update.approvedAt = data.approvedAt;
        if (data.rejectedAt !== undefined) update.rejectedAt = data.rejectedAt;
        if (data.publishedAt !== undefined) update.publishedAt = data.publishedAt;
        if (data.soldOrRentedAt !== undefined) update.soldOrRentedAt = data.soldOrRentedAt;

        if (data.assignedAgentId !== undefined) {
          update.assignedAgent =
            data.assignedAgentId === null
              ? { disconnect: true }
              : { connect: { id: data.assignedAgentId } };
        }

        if (data.propertyTypeId !== undefined) {
          const type = await tx.propertyType.findFirst({
            where: { id: data.propertyTypeId, isActive: true },
          });

          if (!type) {
            throw new AppError(400, 'INVALID_PROPERTY_TYPE', 'The selected property type does not exist.');
          }

          update.propertyType = { connect: { id: type.id } };
          update.category = type.category;
        }

        if (data.locationId !== undefined) {
          const location = await tx.location.findFirst({
            where: { id: data.locationId, isActive: true, deletedAt: null },
          });

          if (!location) {
            throw new AppError(400, 'INVALID_LOCATION', 'The selected location does not exist or is not active.');
          }

          update.location = { connect: { id: location.id } };
        }

        if (data.developerId !== undefined) {
          if (data.developerId === null) {
            update.developer = { disconnect: true };
          } else {
            const developer = await tx.developer.findFirst({
              where: { id: data.developerId, deletedAt: null },
            });

            if (!developer) {
              throw new AppError(400, 'INVALID_DEVELOPER', 'The selected developer does not exist.');
            }

            update.developer = { connect: { id: developer.id } };
          }
        }

        if (data.amenityIds !== undefined) {
          if (data.amenityIds.length > 0) {
            const amenityCount = await tx.amenity.count({
              where: { id: { in: data.amenityIds }, isActive: true },
            });

            if (amenityCount !== data.amenityIds.length) {
              throw new AppError(400, 'INVALID_AMENITY', 'One or more selected amenities do not exist.');
            }
          }

          update.amenities = {
            deleteMany: {},
            create: data.amenityIds.map((amenityId) => ({ amenityId })),
          };
        }

        if (data.specifications !== undefined) {
          update.specifications = {
            deleteMany: {},
            create: data.specifications.map((spec) => ({
              name: spec.name,
              value: spec.value,
              sortOrder: spec.sortOrder,
            })),
          };
        }

        const property = await tx.property.update({
          where: { id },
          data: update,
          include: PROPERTY_INCLUDE,
        });

        return toPropertyRecord(property);
      });
    },

    async softDeleteProperty(id: string, deletedAt: Date) {
      await prisma.property.updateMany({
        where: { id, deletedAt: null },
        data: { deletedAt },
      });
    },

    async findUserForAssignment(userId: string): Promise<AssignableUser | null> {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          name: true,
          email: true,
          status: true,
          deletedAt: true,
          roles: { include: { role: { select: { slug: true } } } },
        },
      });

      if (!user) {
        return null;
      }

      return {
        id: user.id,
        name: user.name,
        email: user.email,
        status: user.status,
        deletedAt: user.deletedAt,
        roles: user.roles.map((assignment) => assignment.role.slug),
      };
    },

    async recordAuditLog(entry) {
      await prisma.auditLog.create({
        data: {
          userId: entry.userId,
          action: entry.action,
          entityType: entry.entityType,
          entityId: entry.entityId ?? null,
          newValues:
            entry.newValues === undefined || entry.newValues === null
              ? undefined
              : (entry.newValues as Prisma.InputJsonValue),
          ipAddress: entry.ipAddress ?? null,
          userAgent: entry.userAgent ?? null,
          requestId: entry.requestId ?? null,
        },
      });
    },
  };
}
