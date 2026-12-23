import { Prisma, type PrismaClient } from '@prisma/client';
import { AppError } from '../../utils/app-error';
import type {
  AccountRecord,
  AuditLogEntry,
  AuthRepository,
  CreateUserInput,
  NewRefreshToken,
  ProfileUpdateData,
  RefreshTokenRecord,
  StoredRole,
} from './auth.types';

const USER_INCLUDE = {
  roles: { include: { role: true } },
} satisfies Prisma.UserInclude;

type UserWithRoles = Prisma.UserGetPayload<{ include: typeof USER_INCLUDE }>;

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter((item): item is string => typeof item === 'string');
}

function toAccountRecord(user: UserWithRoles): AccountRecord {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    passwordHash: user.passwordHash,
    status: user.status,
    emailVerifiedAt: user.emailVerifiedAt,
    phoneVerifiedAt: user.phoneVerifiedAt,
    avatarUrl: user.avatarUrl,
    bio: user.bio,
    agencyName: user.agencyName,
    agentTitle: user.agentTitle,
    agentLicenseNumber: user.agentLicenseNumber,
    agentSpecialties: user.agentSpecialties === null ? null : toStringArray(user.agentSpecialties),
    lastLoginAt: user.lastLoginAt,
    deletedAt: user.deletedAt,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    roles: user.roles.map((assignment) => ({
      slug: assignment.role.slug,
      name: assignment.role.name,
      permissions: toStringArray(assignment.role.permissions),
    })),
  };
}

/** Prisma-backed identity repository. */
export function createPrismaAuthRepository(prisma: PrismaClient): AuthRepository {
  const findUserById = async (id: string): Promise<AccountRecord | null> => {
    const user = await prisma.user.findUnique({ where: { id }, include: USER_INCLUDE });
    return user ? toAccountRecord(user) : null;
  };

  return {
    async findUserByEmail(email) {
      const user = await prisma.user.findUnique({ where: { email }, include: USER_INCLUDE });
      return user ? toAccountRecord(user) : null;
    },

    findUserById,

    async createUser(input: CreateUserInput) {
      const role = await prisma.role.findUnique({ where: { slug: input.roleSlug } });

      if (!role) {
        throw new AppError(
          500,
          'ROLE_NOT_CONFIGURED',
          `The "${input.roleSlug}" role is not configured. Run the database seed.`,
          { isOperational: false },
        );
      }

      try {
        const user = await prisma.user.create({
          data: {
            name: input.name,
            email: input.email,
            phone: input.phone,
            passwordHash: input.passwordHash,
            roles: { create: { role: { connect: { id: role.id } } } },
          },
          include: USER_INCLUDE,
        });

        return toAccountRecord(user);
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
          const target = String((error.meta as { target?: unknown } | undefined)?.target ?? '');

          if (target.includes('phone')) {
            throw new AppError(409, 'PHONE_IN_USE', 'This phone number is already registered.');
          }

          throw new AppError(409, 'EMAIL_IN_USE', 'An account with this email address already exists.');
        }

        throw error;
      }
    },

    async updateProfile(userId: string, data: ProfileUpdateData) {
      const update: Prisma.UserUpdateInput = {};

      if (data.name !== undefined) update.name = data.name;
      if (data.phone !== undefined) update.phone = data.phone;
      if (data.avatarUrl !== undefined) update.avatarUrl = data.avatarUrl;
      if (data.bio !== undefined) update.bio = data.bio;
      if (data.agencyName !== undefined) update.agencyName = data.agencyName;
      if (data.agentTitle !== undefined) update.agentTitle = data.agentTitle;
      if (data.agentLicenseNumber !== undefined) update.agentLicenseNumber = data.agentLicenseNumber;
      if (data.agentSpecialties !== undefined) {
        update.agentSpecialties =
          data.agentSpecialties === null ? Prisma.JsonNull : data.agentSpecialties;
      }

      try {
        const user = await prisma.user.update({
          where: { id: userId },
          data: update,
          include: USER_INCLUDE,
        });

        return toAccountRecord(user);
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
          throw new AppError(409, 'PHONE_IN_USE', 'This phone number is already registered.');
        }

        throw error;
      }
    },

    async updatePassword(userId: string, passwordHash: string) {
      await prisma.user.update({ where: { id: userId }, data: { passwordHash } });
    },

    async touchLastLogin(userId: string, at: Date) {
      await prisma.user.update({ where: { id: userId }, data: { lastLoginAt: at } });
    },

    async createRefreshToken(token: NewRefreshToken) {
      await prisma.refreshToken.create({
        data: {
          id: token.id,
          userId: token.userId,
          tokenHash: token.tokenHash,
          familyId: token.familyId,
          expiresAt: token.expiresAt,
          ipAddress: token.ipAddress,
          userAgent: token.userAgent,
        },
      });
    },

    async findRefreshTokenByHash(tokenHash: string): Promise<RefreshTokenRecord | null> {
      const token = await prisma.refreshToken.findUnique({
        where: { tokenHash },
        select: {
          id: true,
          userId: true,
          tokenHash: true,
          familyId: true,
          expiresAt: true,
          revokedAt: true,
        },
      });

      return token;
    },

    async rotateRefreshToken(oldTokenId: string, replacement: NewRefreshToken, at: Date) {
      return prisma.$transaction(async (tx) => {
        const revoked = await tx.refreshToken.updateMany({
          where: { id: oldTokenId, revokedAt: null },
          data: { revokedAt: at, replacedById: replacement.id },
        });

        if (revoked.count === 0) {
          return false;
        }

        await tx.refreshToken.create({
          data: {
            id: replacement.id,
            userId: replacement.userId,
            tokenHash: replacement.tokenHash,
            familyId: replacement.familyId,
            expiresAt: replacement.expiresAt,
            ipAddress: replacement.ipAddress,
            userAgent: replacement.userAgent,
          },
        });

        return true;
      });
    },

    async revokeRefreshToken(id: string, at: Date) {
      await prisma.refreshToken.updateMany({
        where: { id, revokedAt: null },
        data: { revokedAt: at },
      });
    },

    async revokeFamily(familyId: string, at: Date) {
      await prisma.refreshToken.updateMany({
        where: { familyId, revokedAt: null },
        data: { revokedAt: at },
      });
    },

    async revokeAllUserTokens(userId: string, at: Date) {
      await prisma.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: at },
      });
    },

    async listRoles(): Promise<StoredRole[]> {
      const roles = await prisma.role.findMany({ orderBy: { name: 'asc' } });

      return roles.map((role) => ({
        id: role.id,
        name: role.name,
        slug: role.slug,
        description: role.description,
        permissions: toStringArray(role.permissions),
        isSystem: role.isSystem,
      }));
    },

    async recordAuditLog(entry: AuditLogEntry) {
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
