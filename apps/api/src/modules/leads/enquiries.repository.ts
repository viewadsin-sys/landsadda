import { Prisma, type PrismaClient } from '@prisma/client';
import { PROPERTY_INCLUDE, toPropertyRecord } from '../properties/properties.repository';
import type {
  CreateEnquiryData,
  EnquiryListFilters,
  EnquiryRecord,
  EnquiryRepository,
  LeadActivityRecord,
  LeadRecord,
  NewNotificationInput,
  RecentEnquiryLookup,
} from './leads.types';

const USER_SELECT = { id: true, name: true, email: true } as const;

export const ENQUIRY_INCLUDE = {
  property: { include: PROPERTY_INCLUDE },
  user: { select: USER_SELECT },
  lead: {
    include: {
      assignedAgent: { select: USER_SELECT },
      assignedBy: { select: USER_SELECT },
      activities: {
        orderBy: { createdAt: 'desc' },
        include: { actor: { select: USER_SELECT } },
      },
    },
  },
} satisfies Prisma.EnquiryInclude;

export type EnquiryRow = Prisma.EnquiryGetPayload<{ include: typeof ENQUIRY_INCLUDE }>;
type EnquiryLeadRow = NonNullable<EnquiryRow['lead']>;
type EnquiryActivityRow = EnquiryLeadRow['activities'][number];

function toActivityRecord(activity: EnquiryActivityRow): LeadActivityRecord {
  return {
    id: activity.id,
    leadId: activity.leadId,
    actorId: activity.actorId,
    type: activity.type,
    note: activity.note,
    dueAt: activity.dueAt,
    completedAt: activity.completedAt,
    createdAt: activity.createdAt,
    actor: activity.actor,
  };
}

function toLeadRecordFromEnquiry(lead: EnquiryLeadRow): LeadRecord {
  return {
    id: lead.id,
    enquiryId: lead.enquiryId,
    propertyId: lead.propertyId,
    assignedAgentId: lead.assignedAgentId,
    assignedById: lead.assignedById,
    status: lead.status,
    priority: lead.priority,
    assignedAt: lead.assignedAt,
    convertedAt: lead.convertedAt,
    closedAt: lead.closedAt,
    createdAt: lead.createdAt,
    updatedAt: lead.updatedAt,
    assignedAgent: lead.assignedAgent,
    assignedBy: lead.assignedBy,
    property: null,
    enquiry: null,
    activities: lead.activities.map(toActivityRecord),
  };
}

export function toEnquiryRecord(enquiry: EnquiryRow): EnquiryRecord {
  return {
    id: enquiry.id,
    propertyId: enquiry.propertyId,
    userId: enquiry.userId,
    name: enquiry.name,
    phone: enquiry.phone,
    email: enquiry.email,
    message: enquiry.message,
    propertyReference: enquiry.propertyReference,
    source: enquiry.source,
    status: enquiry.status,
    ipHash: enquiry.ipHash,
    userAgent: enquiry.userAgent,
    createdAt: enquiry.createdAt,
    updatedAt: enquiry.updatedAt,
    property: enquiry.property ? toPropertyRecord(enquiry.property) : null,
    user: enquiry.user,
    lead: enquiry.lead ? toLeadRecordFromEnquiry(enquiry.lead) : null,
  };
}

function toStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];
}

export function enquiryFilterWhere(filters: EnquiryListFilters): Prisma.EnquiryWhereInput {
  const where: Prisma.EnquiryWhereInput = {};

  if (filters.status) where.status = filters.status;
  if (filters.source) where.source = filters.source;
  if (filters.propertyId) where.propertyId = filters.propertyId;

  if (filters.from || filters.to) {
    where.createdAt = {
      ...(filters.from ? { gte: filters.from } : {}),
      ...(filters.to ? { lte: filters.to } : {}),
    };
  }

  if (filters.q) {
    const terms = filters.q
      .trim()
      .split(/\s+/)
      .filter(Boolean);

    where.AND = terms.map((term) => ({
      OR: [
        { name: { contains: term } },
        { email: { contains: term } },
        { phone: { contains: term } },
        { message: { contains: term } },
        { propertyReference: { contains: term } },
        { property: { title: { contains: term } } },
      ],
    }));
  }

  return where;
}

export function notificationCreateData(items: NewNotificationInput[]) {
  return items.map((item) => ({
    userId: item.userId,
    type: item.type,
    title: item.title,
    message: item.message,
    data:
      item.data === undefined || item.data === null
        ? undefined
        : (item.data as Prisma.InputJsonValue),
  }));
}

/** Prisma-backed enquiries repository. */
export function createPrismaEnquiryRepository(prisma: PrismaClient): EnquiryRepository {
  return {
    async findRecentEnquiry(lookup: RecentEnquiryLookup) {
      const existing = await prisma.enquiry.findFirst({
        where: {
          propertyId: lookup.propertyId,
          createdAt: { gte: lookup.since },
          OR: [{ email: lookup.email }, { phone: lookup.phone }],
        },
        orderBy: { createdAt: 'desc' },
        select: { id: true },
      });

      return existing?.id ?? null;
    },

    async createEnquiry(data: CreateEnquiryData) {
      const enquiry = await prisma.enquiry.create({
        data: {
          name: data.name,
          phone: data.phone,
          email: data.email,
          message: data.message,
          propertyId: data.propertyId,
          propertyReference: data.propertyReference,
          source: data.source,
          status: 'NEW',
          userId: data.userId,
          ipHash: data.ipHash,
          userAgent: data.userAgent,
          createdAt: data.createdAt,
          lead: { create: { propertyId: data.propertyId, status: 'NEW', priority: 'MEDIUM' } },
        },
        include: ENQUIRY_INCLUDE,
      });

      return toEnquiryRecord(enquiry);
    },

    async findLeadRecipientIds() {
      const users = await prisma.user.findMany({
        where: { status: 'ACTIVE', deletedAt: null },
        select: {
          id: true,
          roles: { include: { role: { select: { permissions: true } } } },
        },
      });

      return users
        .filter((user) =>
          user.roles.some((assignment) => {
            const permissions = toStringArray(assignment.role.permissions);
            return permissions.includes('*') || permissions.includes('leads.read');
          }),
        )
        .map((user) => user.id);
    },

    async createNotifications(items) {
      if (items.length === 0) return;
      await prisma.notification.createMany({ data: notificationCreateData(items) });
    },

    async findEnquiryById(id) {
      const enquiry = await prisma.enquiry.findUnique({
        where: { id },
        include: ENQUIRY_INCLUDE,
      });

      return enquiry ? toEnquiryRecord(enquiry) : null;
    },

    async listEnquiriesForUser(userId, page, limit) {
      const where: Prisma.EnquiryWhereInput = { userId };

      const [total, enquiries] = await prisma.$transaction([
        prisma.enquiry.count({ where }),
        prisma.enquiry.findMany({
          where,
          include: ENQUIRY_INCLUDE,
          orderBy: { createdAt: 'desc' },
          skip: (page - 1) * limit,
          take: limit,
        }),
      ]);

      return { items: enquiries.map(toEnquiryRecord), total };
    },

    async listEnquiries(filters, page, limit) {
      const where = enquiryFilterWhere(filters);

      const [total, enquiries] = await prisma.$transaction([
        prisma.enquiry.count({ where }),
        prisma.enquiry.findMany({
          where,
          include: ENQUIRY_INCLUDE,
          orderBy: { createdAt: 'desc' },
          skip: (page - 1) * limit,
          take: limit,
        }),
      ]);

      return { items: enquiries.map(toEnquiryRecord), total };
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
