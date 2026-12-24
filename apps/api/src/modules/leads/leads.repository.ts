import { Prisma, type PrismaClient } from '@prisma/client';
import { PROPERTY_INCLUDE, toPropertyRecord } from '../properties/properties.repository';
import { notificationCreateData } from './enquiries.repository';
import type {
  LeadActivityRecord,
  LeadListFilters,
  LeadRecord,
  LeadRepository,
} from './leads.types';

const USER_SELECT = { id: true, name: true, email: true } as const;
const ACTIVITY_ACTOR_SELECT = { select: USER_SELECT } as const;

const LEAD_SUMMARY_INCLUDE = {
  enquiry: true,
  property: { include: PROPERTY_INCLUDE },
  assignedAgent: { select: USER_SELECT },
  assignedBy: { select: USER_SELECT },
} satisfies Prisma.LeadInclude;

const LEAD_DETAIL_INCLUDE = {
  ...LEAD_SUMMARY_INCLUDE,
  activities: {
    orderBy: { createdAt: 'desc' },
    include: { actor: ACTIVITY_ACTOR_SELECT },
  },
} satisfies Prisma.LeadInclude;

type LeadActivityRow = Prisma.EnquiryActivityGetPayload<{
  include: { actor: typeof ACTIVITY_ACTOR_SELECT };
}>;

type LeadRow = Prisma.LeadGetPayload<{ include: typeof LEAD_SUMMARY_INCLUDE }> & {
  activities?: LeadActivityRow[];
};

function toActivityRecord(activity: LeadActivityRow): LeadActivityRecord {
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

export function toLeadRecord(lead: LeadRow): LeadRecord {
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
    property: lead.property ? toPropertyRecord(lead.property) : null,
    enquiry: {
      id: lead.enquiry.id,
      propertyId: lead.enquiry.propertyId,
      propertyReference: lead.enquiry.propertyReference,
      source: lead.enquiry.source,
      status: lead.enquiry.status,
      name: lead.enquiry.name,
      email: lead.enquiry.email,
      phone: lead.enquiry.phone,
      message: lead.enquiry.message,
      userId: lead.enquiry.userId,
      createdAt: lead.enquiry.createdAt,
      updatedAt: lead.enquiry.updatedAt,
    },
    activities: (lead.activities ?? []).map(toActivityRecord),
  };
}

function leadFilterWhere(filters: LeadListFilters): Prisma.LeadWhereInput {
  const where: Prisma.LeadWhereInput = {};

  if (filters.status) where.status = filters.status;
  if (filters.priority) where.priority = filters.priority;
  if (filters.propertyId) where.propertyId = filters.propertyId;

  if (filters.assignedAgentId !== undefined) {
    where.assignedAgentId = filters.assignedAgentId;
  } else if (filters.unassigned) {
    where.assignedAgentId = null;
  }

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
        { enquiry: { name: { contains: term } } },
        { enquiry: { email: { contains: term } } },
        { enquiry: { phone: { contains: term } } },
        { enquiry: { message: { contains: term } } },
        { enquiry: { propertyReference: { contains: term } } },
        { property: { title: { contains: term } } },
      ],
    }));
  }

  return where;
}

/** Prisma-backed leads repository. */
export function createPrismaLeadRepository(prisma: PrismaClient): LeadRepository {
  return {
    async listLeads(filters, page, limit) {
      const where = leadFilterWhere(filters);

      const [total, leads] = await prisma.$transaction([
        prisma.lead.count({ where }),
        prisma.lead.findMany({
          where,
          include: LEAD_SUMMARY_INCLUDE,
          orderBy: { createdAt: 'desc' },
          skip: (page - 1) * limit,
          take: limit,
        }),
      ]);

      return { items: leads.map(toLeadRecord), total };
    },

    async findLeadById(id) {
      const lead = await prisma.lead.findUnique({
        where: { id },
        include: LEAD_DETAIL_INCLUDE,
      });

      return lead ? toLeadRecord(lead) : null;
    },

    async findLeadByEnquiryId(enquiryId) {
      const lead = await prisma.lead.findUnique({
        where: { enquiryId },
        include: LEAD_DETAIL_INCLUDE,
      });

      return lead ? toLeadRecord(lead) : null;
    },

    async findUserById(userId) {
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

      if (!user) return null;

      return {
        id: user.id,
        name: user.name,
        email: user.email,
        status: user.status,
        deletedAt: user.deletedAt,
        roles: user.roles.map((assignment) => assignment.role.slug),
      };
    },

    async assignLead(leadId, input) {
      return prisma.$transaction(async (tx) => {
        await tx.lead.update({
          where: { id: leadId },
          data: {
            assignedAgentId: input.assignedAgentId,
            assignedById: input.assignedById,
            assignedAt: input.assignedAgentId ? input.at : null,
            ...(input.priority ? { priority: input.priority } : {}),
          },
        });

        await tx.enquiryActivity.create({
          data: {
            leadId,
            actorId: input.assignedById,
            type: 'ASSIGNMENT',
            note: input.activityNote,
            createdAt: input.at,
          },
        });

        const updated = await tx.lead.findUniqueOrThrow({
          where: { id: leadId },
          include: LEAD_DETAIL_INCLUDE,
        });

        return toLeadRecord(updated);
      });
    },

    async updateLeadStatus(leadId, input) {
      return prisma.$transaction(async (tx) => {
        const current = await tx.lead.findUniqueOrThrow({
          where: { id: leadId },
          select: { enquiryId: true },
        });

        await tx.lead.update({
          where: { id: leadId },
          data: {
            status: input.status,
            ...(input.convertedAt !== undefined ? { convertedAt: input.convertedAt } : {}),
            ...(input.closedAt !== undefined ? { closedAt: input.closedAt } : {}),
          },
        });

        await tx.enquiry.update({
          where: { id: current.enquiryId },
          data: { status: input.status },
        });

        await tx.enquiryActivity.create({
          data: {
            leadId,
            actorId: input.actorId,
            type: 'STATUS_CHANGE',
            note: input.note,
            createdAt: input.at,
          },
        });

        const updated = await tx.lead.findUniqueOrThrow({
          where: { id: leadId },
          include: LEAD_DETAIL_INCLUDE,
        });

        return toLeadRecord(updated);
      });
    },

    async addActivity(input) {
      const activity = await prisma.enquiryActivity.create({
        data: {
          leadId: input.leadId,
          actorId: input.actorId,
          type: input.type,
          note: input.note,
          dueAt: input.dueAt,
          completedAt: input.completedAt,
          createdAt: input.createdAt,
        },
        include: { actor: ACTIVITY_ACTOR_SELECT },
      });

      return toActivityRecord(activity);
    },

    async createNotifications(items) {
      if (items.length === 0) return;
      await prisma.notification.createMany({ data: notificationCreateData(items) });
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
