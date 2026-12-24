import type { LeadStatusValue } from '@landsadda/shared-types';
import { logger } from '../../config/logger';
import { AppError } from '../../utils/app-error';
import { toActivitySummary, toLeadDetail, toLeadSummary } from './leads.mappers';
import type { LeadRecord, LeadService, LeadServiceOptions } from './leads.types';

/** Allowed lead status changes. Every other change returns 409 INVALID_STATUS_TRANSITION. */
export const LEAD_STATUS_TRANSITIONS: Record<LeadStatusValue, readonly LeadStatusValue[]> = {
  NEW: ['CONTACTED', 'FOLLOW_UP', 'CLOSED'],
  CONTACTED: ['FOLLOW_UP', 'INTERESTED', 'CONVERTED', 'CLOSED'],
  FOLLOW_UP: ['CONTACTED', 'INTERESTED', 'CONVERTED', 'CLOSED'],
  INTERESTED: ['FOLLOW_UP', 'CONVERTED', 'CLOSED'],
  CONVERTED: ['CLOSED'],
  CLOSED: ['CONTACTED', 'FOLLOW_UP', 'INTERESTED'],
};

const AGENT_ROLE_SLUG = 'agent';

export function createLeadService(options: LeadServiceOptions): LeadService {
  const { repository } = options;
  const now = options.now ?? ((): Date => new Date());

  const recordAudit = async (
    entry: Parameters<typeof repository.recordAuditLog>[0],
  ): Promise<void> => {
    try {
      await repository.recordAuditLog(entry);
    } catch (error) {
      logger.warn({ err: error }, 'Failed to write lead audit log entry');
    }
  };

  const notify = async (items: Parameters<typeof repository.createNotifications>[0]) => {
    try {
      await repository.createNotifications(items);
    } catch (error) {
      logger.warn({ err: error }, 'Failed to create lead notifications');
    }
  };

  const requireLead = async (id: string): Promise<LeadRecord> => {
    const lead = await repository.findLeadById(id);

    if (!lead) {
      throw new AppError(404, 'LEAD_NOT_FOUND', 'Lead was not found.');
    }

    return lead;
  };

  return {
    async listAdmin(filters, page, limit) {
      const result = await repository.listLeads(filters, page, limit);

      return {
        items: result.items.map(toLeadSummary),
        total: result.total,
        page,
        limit,
      };
    },

    async getAdminLead(id) {
      return toLeadDetail(await requireLead(id));
    },

    async listAgent(agent, filters, page, limit) {
      const result = await repository.listLeads(
        { ...filters, assignedAgentId: agent.id },
        page,
        limit,
      );

      return {
        items: result.items.map(toLeadSummary),
        total: result.total,
        page,
        limit,
      };
    },

    async getAgentLead(agent, id) {
      const lead = await repository.findLeadById(id);

      if (!lead || lead.assignedAgentId !== agent.id) {
        throw new AppError(404, 'LEAD_NOT_FOUND', 'Lead was not found.');
      }

      return toLeadDetail(lead);
    },

    async assignLead(actor, enquiryId, input) {
      const lead = await repository.findLeadByEnquiryId(enquiryId);

      if (!lead) {
        throw new AppError(404, 'ENQUIRY_NOT_FOUND', 'Enquiry was not found.');
      }

      let agent: Awaited<ReturnType<typeof repository.findUserById>> = null;

      if (input.agentId !== null) {
        agent = await repository.findUserById(input.agentId);

        if (
          !agent ||
          agent.status !== 'ACTIVE' ||
          agent.deletedAt !== null ||
          !agent.roles.includes(AGENT_ROLE_SLUG)
        ) {
          throw new AppError(400, 'INVALID_AGENT', 'Select an active agent.');
        }
      }

      const at = now();
      const updated = await repository.assignLead(lead.id, {
        assignedAgentId: agent?.id ?? null,
        assignedById: actor.id,
        priority: input.priority,
        at,
        activityNote: agent ? `Assigned to ${agent.name}` : 'Lead unassigned',
      });

      if (agent) {
        const propertyText = updated.property
          ? ` is interested in ${updated.property.title}`
          : ' sent an enquiry';

        await notify([
          {
            userId: agent.id,
            type: 'ENQUIRY_ASSIGNED',
            title: 'New lead assigned to you',
            message: `${updated.enquiry?.name ?? 'A customer'}${propertyText}.`,
            data: {
              leadId: updated.id,
              enquiryId: updated.enquiryId,
              propertyId: updated.propertyId,
            },
          },
        ]);
      }

      await recordAudit({
        userId: actor.id,
        action: 'lead.assigned',
        entityType: 'lead',
        entityId: updated.id,
        newValues: {
          enquiryId: updated.enquiryId,
          assignedAgentId: agent?.id ?? null,
          priority: updated.priority,
        },
      });

      return toLeadDetail(updated);
    },

    async changeStatus(actor, leadId, input) {
      const lead = await requireLead(leadId);

      if (!LEAD_STATUS_TRANSITIONS[lead.status].includes(input.status)) {
        throw new AppError(
          409,
          'INVALID_STATUS_TRANSITION',
          `A lead cannot move from ${lead.status} to ${input.status}.`,
        );
      }

      const at = now();
      const convertedAt =
        input.status === 'CONVERTED' && lead.convertedAt === null ? at : undefined;
      const closedAt =
        input.status === 'CLOSED'
          ? (lead.closedAt ?? at)
          : lead.closedAt !== null
            ? null
            : undefined;
      const note = input.note ?? `Status changed from ${lead.status} to ${input.status}`;
      const updated = await repository.updateLeadStatus(leadId, {
        status: input.status,
        actorId: actor.id,
        note,
        at,
        convertedAt,
        closedAt,
      });

      await recordAudit({
        userId: actor.id,
        action: 'lead.status_changed',
        entityType: 'lead',
        entityId: leadId,
        newValues: { from: lead.status, to: input.status, note: input.note ?? null },
      });

      return toLeadDetail(updated);
    },

    async addActivity(actor, leadId, input, scope) {
      const lead = await requireLead(leadId);

      if (scope.agentOnly && lead.assignedAgentId !== actor.id) {
        throw new AppError(404, 'LEAD_NOT_FOUND', 'Lead was not found.');
      }

      const created = await repository.addActivity({
        leadId,
        actorId: actor.id,
        type: input.type,
        note: input.note ?? null,
        dueAt: input.dueAt ?? null,
        completedAt: input.completedAt ?? null,
        createdAt: now(),
      });

      await recordAudit({
        userId: actor.id,
        action: 'lead.activity_added',
        entityType: 'lead',
        entityId: leadId,
        newValues: { activityId: created.id, type: created.type },
      });

      return toActivitySummary(created);
    },
  };
}
