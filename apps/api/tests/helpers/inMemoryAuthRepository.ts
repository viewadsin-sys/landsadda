import type { UserStatus } from '@prisma/client';
import { AppError } from '../../src/utils/app-error';
import type {
  AccountRecord,
  AuditLogEntry,
  AuthRepository,
  CreateUserInput,
  NewRefreshToken,
  ProfileUpdateData,
  RefreshTokenRecord,
  StoredRole,
} from '../../src/modules/auth/auth.types';

interface StoredUser extends AccountRecord {
  roleSlugs: string[];
}

const roleCatalog: StoredRole[] = [
  {
    id: 'role-user',
    name: 'User',
    slug: 'user',
    description: 'Public registered user.',
    permissions: ['profile.read', 'profile.update', 'favorites.manage', 'saved_searches.manage', 'enquiries.create'],
    isSystem: true,
  },
  {
    id: 'role-agent',
    name: 'Agent',
    slug: 'agent',
    description: 'Works on assigned properties and leads.',
    permissions: ['dashboard.read', 'profile.read', 'profile.update', 'properties.read.assigned', 'leads.read.assigned'],
    isSystem: true,
  },
  {
    id: 'role-admin',
    name: 'Admin',
    slug: 'admin',
    description: 'Manages the platform.',
    permissions: ['dashboard.read', 'profile.read', 'profile.update', 'users.manage', 'properties.approve', 'leads.assign'],
    isSystem: true,
  },
  {
    id: 'role-super-admin',
    name: 'Super Admin',
    slug: 'super-admin',
    description: 'Full access.',
    permissions: ['*'],
    isSystem: true,
  },
];

export interface InMemoryAuthRepository extends AuthRepository {
  /** Direct access for assertions. */
  users: StoredUser[];
  refreshTokens: Array<RefreshTokenRecord & { replacedById: string | null; familyId: string }>;
  auditLogs: AuditLogEntry[];
  addUser(input: {
    name: string;
    email: string;
    passwordHash: string;
    roleSlugs?: string[];
    status?: UserStatus;
    deletedAt?: Date | null;
    phone?: string | null;
    emailVerifiedAt?: Date | null;
  }): StoredUser;
  setUserStatus(userId: string, status: UserStatus): void;
}

function withRoles(user: StoredUser): AccountRecord {
  const roles = roleCatalog.filter((role) => user.roleSlugs.includes(role.slug));
  const { roleSlugs: _roleSlugs, ...rest } = user;
  void _roleSlugs;

  return structuredClone({
    ...rest,
    roles: roles.map((role) => ({
      slug: role.slug,
      name: role.name,
      permissions: role.permissions,
    })),
  });
}

/** In-memory implementation of the identity repository for service and HTTP tests. */
export function createInMemoryAuthRepository(): InMemoryAuthRepository {
  const users: StoredUser[] = [];
  const refreshTokens: InMemoryAuthRepository['refreshTokens'] = [];
  const auditLogs: AuditLogEntry[] = [];
  let sequence = 0;

  const nextId = (prefix: string): string => {
    sequence += 1;
    return `${prefix}-${sequence.toString().padStart(4, '0')}`;
  };

  const findStoredUser = (id: string): StoredUser | undefined =>
    users.find((user) => user.id === id);

  return {
    users,
    refreshTokens,
    auditLogs,

    addUser(input) {
      const now = new Date('2026-01-01T00:00:00.000Z');
      const user: StoredUser = {
        id: nextId('user'),
        name: input.name,
        email: input.email,
        phone: input.phone ?? null,
        passwordHash: input.passwordHash,
        status: input.status ?? 'ACTIVE',
        emailVerifiedAt: input.emailVerifiedAt ?? null,
        phoneVerifiedAt: null,
        avatarUrl: null,
        bio: null,
        agencyName: null,
        agentTitle: null,
        agentLicenseNumber: null,
        agentSpecialties: null,
        lastLoginAt: null,
        deletedAt: input.deletedAt ?? null,
        createdAt: now,
        updatedAt: now,
        roles: [],
        roleSlugs: input.roleSlugs ?? ['user'],
      };

      users.push(user);
      return user;
    },

    setUserStatus(userId, status) {
      const user = findStoredUser(userId);

      if (user) {
        user.status = status;
      }
    },

    async findUserByEmail(email) {
      const user = users.find((item) => item.email === email);
      return user ? withRoles(user) : null;
    },

    async findUserById(id) {
      const user = findStoredUser(id);
      return user ? withRoles(user) : null;
    },

    async createUser(input: CreateUserInput) {
      if (users.some((user) => user.email === input.email)) {
        throw new AppError(409, 'EMAIL_IN_USE', 'An account with this email address already exists.');
      }

      if (input.phone && users.some((user) => user.phone === input.phone)) {
        throw new AppError(409, 'PHONE_IN_USE', 'This phone number is already registered.');
      }

      if (!roleCatalog.some((role) => role.slug === input.roleSlug)) {
        throw new AppError(500, 'ROLE_NOT_CONFIGURED', `The "${input.roleSlug}" role is not configured.`);
      }

      const now = new Date();
      const user: StoredUser = {
        id: nextId('user'),
        name: input.name,
        email: input.email,
        phone: input.phone,
        passwordHash: input.passwordHash,
        status: 'ACTIVE',
        emailVerifiedAt: null,
        phoneVerifiedAt: null,
        avatarUrl: null,
        bio: null,
        agencyName: null,
        agentTitle: null,
        agentLicenseNumber: null,
        agentSpecialties: null,
        lastLoginAt: null,
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
        roles: [],
        roleSlugs: [input.roleSlug],
      };

      users.push(user);
      return withRoles(user);
    },

    async updateProfile(userId: string, data: ProfileUpdateData) {
      const user = findStoredUser(userId);

      if (!user) {
        throw new AppError(404, 'USER_NOT_FOUND', 'User account was not found.');
      }

      if (data.phone !== undefined && data.phone !== null) {
        if (users.some((item) => item.id !== userId && item.phone === data.phone)) {
          throw new AppError(409, 'PHONE_IN_USE', 'This phone number is already registered.');
        }
      }

      Object.assign(user, data, { updatedAt: new Date() });
      return withRoles(user);
    },

    async updatePassword(userId, passwordHash) {
      const user = findStoredUser(userId);

      if (!user) {
        throw new AppError(404, 'USER_NOT_FOUND', 'User account was not found.');
      }

      user.passwordHash = passwordHash;
      user.updatedAt = new Date();
    },

    async touchLastLogin(userId, at) {
      const user = findStoredUser(userId);

      if (user) {
        user.lastLoginAt = at;
      }
    },

    async createRefreshToken(token: NewRefreshToken) {
      refreshTokens.push({
        id: token.id,
        userId: token.userId,
        tokenHash: token.tokenHash,
        familyId: token.familyId,
        expiresAt: token.expiresAt,
        revokedAt: null,
        replacedById: null,
      });
    },

    async findRefreshTokenByHash(tokenHash) {
      const token = refreshTokens.find((item) => item.tokenHash === tokenHash);
      return token ? structuredClone(token) : null;
    },

    async rotateRefreshToken(oldTokenId, replacement, at) {
      const existing = refreshTokens.find((item) => item.id === oldTokenId);

      if (!existing || existing.revokedAt) {
        return false;
      }

      existing.revokedAt = at;
      existing.replacedById = replacement.id;
      refreshTokens.push({
        id: replacement.id,
        userId: replacement.userId,
        tokenHash: replacement.tokenHash,
        familyId: replacement.familyId,
        expiresAt: replacement.expiresAt,
        revokedAt: null,
        replacedById: null,
      });

      return true;
    },

    async revokeRefreshToken(id, at) {
      const token = refreshTokens.find((item) => item.id === id);

      if (token && !token.revokedAt) {
        token.revokedAt = at;
      }
    },

    async revokeFamily(familyId, at) {
      for (const token of refreshTokens) {
        if (token.familyId === familyId && !token.revokedAt) {
          token.revokedAt = at;
        }
      }
    },

    async revokeAllUserTokens(userId, at) {
      for (const token of refreshTokens) {
        if (token.userId === userId && !token.revokedAt) {
          token.revokedAt = at;
        }
      }
    },

    async listRoles() {
      return structuredClone(roleCatalog);
    },

    async recordAuditLog(entry) {
      auditLogs.push(structuredClone(entry));
    },
  };
}
