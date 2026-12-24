import { randomUUID } from 'node:crypto';
import type {
  ActivityTypeValue,
  EnquirySourceValue,
  EnquiryStatusValue,
  LeadPriorityValue,
  LeadStatusValue,
} from '@landsadda/shared-types';
import type { AuditLogEntry } from '../../src/modules/auth/auth.types';
import type { AssignableUser, PropertyRecord } from '../../src/modules/properties/properties.types';
import type {
  AssignLeadData,
  CreateEnquiryData,
  EnquiryListFilters,
  EnquiryRecord,
  EnquiryRepository,
  LeadActivityRecord,
  LeadEnquiryContactRecord,
  LeadListFilters,
  LeadRecord,
  LeadRepository,
  LeadUserRecord,
  NewLeadActivityData,
  NewNotificationInput,
  RecentEnquiryLookup,
  UpdateLeadStatusData,
} from '../../src/modules/leads/leads.types';
import type { InMemoryAuthRepository } from './inMemoryAuthRepository';
import type { InMemoryPropertyRepository } from './inMemoryPropertyRepository';
import type { InMemoryNotificationStore } from './inMemoryNotifications';

interface StoredEnquiry {
  id: string;
  propertyId: string | null;
  userId: string | null;
  name: string;
  phone: string;
  email: string;
  message: string;
  propertyReference: string | null;
  source: EnquirySourceValue;
  status: EnquiryStatusValue;
  ipHash: string | null;
  userAgent: string | null;
  createdAt: Date;
  updatedAt: Date;
}

interface StoredLead {
  id: string;
  enquiryId: string;
  propertyId: string | null;
  assignedAgentId: string | null;
  assignedById: string | null;
  status: LeadStatusValue;
  priority: LeadPriorityValue;
  assignedAt: Date | null;
  convertedAt: Date | null;
  closedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface InMemoryLeadsRepositories {
  enquiryRepository: EnquiryRepository;
  leadRepository: LeadRepository;
  enquiries: StoredEnquiry[];
  leads: StoredLead[];
  activities: LeadActivityRecord[];
  auditLogs: AuditLogEntry[];
}

export interface InMemoryLeadsOptions {
  propertyRepository: InMemoryPropertyRepository;
  authRepository: InMemoryAuthRepository;
  notificationStore: InMemoryNotificationStore;
  now?: () => Date;
}

function pageOf<T>(items: T[], page: number, limit: number): T[] {
  const start = (page - 1) * limit;
  return items.slice(start, start + limit);
}

function byNewest<T>(items: T[], getDate: (item: T) => Date): T[] {
  return items
    .map((item, index) => ({ item, index }))
    .sort(
      (left, right) =>
        getDate(right.item).getTime() - getDate(left.item).getTime() ||
        right.index - left.index,
    )
    .map((entry) => entry.item);
}

function matchesTerms(terms: string[], values: Array<string | null | undefined>): boolean {
  if (terms.length === 0) return true;
  const haystack = values
    .filter((value): value is string => typeof value === 'string')
    .join(' ')
    .toLowerCase();
  return terms.every((term) => haystack.includes(term));
}

export function createInMemoryLeadsRepositories(
  options: InMemoryLeadsOptions,
): InMemoryLeadsRepositories {
  const { propertyRepository, authRepository, notificationStore } = options;
  const clock = options.now ?? ((): Date => new Date());
  const enquiries: StoredEnquiry[] = [];
  const leads: StoredLead[] = [];
  const activities: LeadActivityRecord[] = [];
  const auditLogs: AuditLogEntry[] = [];

  const resolveUser = async (id: string | null): Promise<LeadUserRecord | null> => {
    if (!id) return null;
    const account = await authRepository.findUserById(id);
    return account ? { id: account.id, name: account.name, email: account.email } : null;
  };

  const findProperty = (id: string | null): PropertyRecord | null => {
    if (!id) return null;
    const property = propertyRepository.properties.find(
      (item) => item.id === id && item.deletedAt === null,
    );
    return property ? structuredClone(property) : null;
  };

  const storedLeadForEnquiry = (enquiryId: string): StoredLead | null =>
    leads.find((lead) => lead.enquiryId === enquiryId) ?? null;

  const contactOf = (enquiry: StoredEnquiry): LeadEnquiryContactRecord => ({
    id: enquiry.id,
    propertyId: enquiry.propertyId,
    propertyReference: enquiry.propertyReference,
    source: enquiry.source,
    status: enquiry.status,
    name: enquiry.name,
    email: enquiry.email,
    phone: enquiry.phone,
    message: enquiry.message,
    userId: enquiry.userId,
    createdAt: enquiry.createdAt,
    updatedAt: enquiry.updatedAt,
  });

  const toLeadRecord = async (
    stored: StoredLead,
    includeEnquiry: boolean,
  ): Promise<LeadRecord> => {
    const [assignedAgent, assignedBy] = await Promise.all([
      resolveUser(stored.assignedAgentId),
      resolveUser(stored.assignedById),
    ]);

    const leadActivities = await Promise.all(
      byNewest(
        activities.filter((activity) => activity.leadId === stored.id),
        (activity) => activity.createdAt,
      ).map(async (activity) => ({
        ...structuredClone(activity),
        actor: await resolveUser(activity.actorId),
      })),
    );

    const enquiry = includeEnquiry
      ? enquiries.find((item) => item.id === stored.enquiryId)
      : undefined;

    return {
      ...stored,
      assignedAgent,
      assignedBy,
      property: findProperty(stored.propertyId),
      enquiry: enquiry ? contactOf(enquiry) : null,
      activities: leadActivities,
    };
  };

  const toEnquiryRecord = async (stored: StoredEnquiry): Promise<EnquiryRecord> => {
    const storedLead = storedLeadForEnquiry(stored.id);

    return {
      ...stored,
      property: findProperty(stored.propertyId),
      user: await resolveUser(stored.userId),
      lead: storedLead ? await toLeadRecord(storedLead, false) : null,
    };
  };

  const enquiryRepository: EnquiryRepository = {
    async findRecentEnquiry(lookup: RecentEnquiryLookup) {
      const matching = enquiries
        .filter(
          (enquiry) =>
            enquiry.propertyId === lookup.propertyId &&
            enquiry.createdAt.getTime() >= lookup.since.getTime() &&
            (enquiry.email === lookup.email || enquiry.phone === lookup.phone),
        )
        .sort((left, right) => right.createdAt.getTime() - left.createdAt.getTime());

      return matching[0]?.id ?? null;
    },

    async createEnquiry(data: CreateEnquiryData) {
      const id = randomUUID();
      const stored: StoredEnquiry = {
        id,
        propertyId: data.propertyId,
        userId: data.userId,
        name: data.name,
        phone: data.phone,
        email: data.email,
        message: data.message,
        propertyReference: data.propertyReference,
        source: data.source,
        status: 'NEW',
        ipHash: data.ipHash,
        userAgent: data.userAgent,
        createdAt: data.createdAt,
        updatedAt: data.createdAt,
      };
      enquiries.push(stored);
      leads.push({
        id: randomUUID(),
        enquiryId: id,
        propertyId: data.propertyId,
        assignedAgentId: null,
        assignedById: null,
        status: 'NEW',
        priority: 'MEDIUM',
        assignedAt: null,
        convertedAt: null,
        closedAt: null,
        createdAt: data.createdAt,
        updatedAt: data.createdAt,
      });

      return toEnquiryRecord(stored);
    },

    async findLeadRecipientIds() {
      const recipients: string[] = [];

      for (const user of authRepository.users) {
        const account = await authRepository.findUserById(user.id);
        if (!account || account.status !== 'ACTIVE' || account.deletedAt !== null) continue;

        const canRead = account.roles.some(
          (role) => role.permissions.includes('*') || role.permissions.includes('leads.read'),
        );

        if (canRead) recipients.push(account.id);
      }

      return recipients;
    },

    async createNotifications(items: NewNotificationInput[]) {
      notificationStore.add(items, clock());
    },

    async findEnquiryById(id) {
      const stored = enquiries.find((enquiry) => enquiry.id === id);
      return stored ? toEnquiryRecord(stored) : null;
    },

    async listEnquiriesForUser(userId, page, limit) {
      const filtered = byNewest(
        enquiries.filter((enquiry) => enquiry.userId === userId),
        (enquiry) => enquiry.createdAt,
      );
      const items = await Promise.all(pageOf(filtered, page, limit).map(toEnquiryRecord));
      return { items, total: filtered.length };
    },

    async listEnquiries(filters: EnquiryListFilters, page, limit) {
      const terms = filters.q
        ? filters.q
            .toLowerCase()
            .trim()
            .split(/\s+/)
            .filter(Boolean)
        : [];

      const filtered = byNewest(
        enquiries.filter((enquiry) => {
          if (filters.status && enquiry.status !== filters.status) return false;
          if (filters.source && enquiry.source !== filters.source) return false;
          if (filters.propertyId && enquiry.propertyId !== filters.propertyId) return false;
          if (filters.from && enquiry.createdAt < filters.from) return false;
          if (filters.to && enquiry.createdAt > filters.to) return false;
          if (
            !matchesTerms(terms, [
              enquiry.name,
              enquiry.email,
              enquiry.phone,
              enquiry.message,
              enquiry.propertyReference,
              findProperty(enquiry.propertyId)?.title,
            ])
          ) {
            return false;
          }
          return true;
        }),
        (enquiry) => enquiry.createdAt,
      );

      const items = await Promise.all(pageOf(filtered, page, limit).map(toEnquiryRecord));
      return { items, total: filtered.length };
    },

    async recordAuditLog(entry) {
      auditLogs.push(structuredClone(entry));
    },
  };

  const leadRepository: LeadRepository = {
    async listLeads(filters: LeadListFilters, page, limit) {
      const terms = filters.q
        ? filters.q
            .toLowerCase()
            .trim()
            .split(/\s+/)
            .filter(Boolean)
        : [];

      const filtered = byNewest(
        leads.filter((lead) => {
          if (filters.status && lead.status !== filters.status) return false;
          if (filters.priority && lead.priority !== filters.priority) return false;
          if (filters.propertyId && lead.propertyId !== filters.propertyId) return false;
          if (filters.assignedAgentId !== undefined && lead.assignedAgentId !== filters.assignedAgentId) {
            return false;
          }
          if (filters.unassigned && lead.assignedAgentId !== null) return false;
          if (filters.from && lead.createdAt < filters.from) return false;
          if (filters.to && lead.createdAt > filters.to) return false;

          const enquiry = enquiries.find((item) => item.id === lead.enquiryId);

          if (
            !matchesTerms(terms, [
              enquiry?.name,
              enquiry?.email,
              enquiry?.phone,
              enquiry?.message,
              enquiry?.propertyReference,
              findProperty(lead.propertyId)?.title,
            ])
          ) {
            return false;
          }

          return true;
        }),
        (lead) => lead.createdAt,
      );

      const items = await Promise.all(
        pageOf(filtered, page, limit).map((lead) => toLeadRecord(lead, true)),
      );
      return { items, total: filtered.length };
    },

    async findLeadById(id) {
      const lead = leads.find((item) => item.id === id);
      return lead ? toLeadRecord(lead, true) : null;
    },

    async findLeadByEnquiryId(enquiryId) {
      const lead = leads.find((item) => item.enquiryId === enquiryId);
      return lead ? toLeadRecord(lead, false) : null;
    },

    async findUserById(userId): Promise<AssignableUser | null> {
      const account = await authRepository.findUserById(userId);

      return account
        ? {
            id: account.id,
            name: account.name,
            email: account.email,
            status: account.status,
            deletedAt: account.deletedAt,
            roles: account.roles.map((role) => role.slug),
          }
        : null;
    },

    async assignLead(leadId, input: AssignLeadData) {
      const lead = leads.find((item) => item.id === leadId);

      if (!lead) throw new Error('Lead not found in test repository');

      lead.assignedAgentId = input.assignedAgentId;
      lead.assignedById = input.assignedById;
      lead.assignedAt = input.assignedAgentId ? input.at : null;
      if (input.priority) lead.priority = input.priority;
      lead.updatedAt = input.at;

      activities.push({
        id: randomUUID(),
        leadId,
        actorId: input.assignedById,
        type: 'ASSIGNMENT',
        note: input.activityNote,
        dueAt: null,
        completedAt: null,
        createdAt: input.at,
        actor: null,
      });

      return toLeadRecord(lead, true);
    },

    async updateLeadStatus(leadId, input: UpdateLeadStatusData) {
      const lead = leads.find((item) => item.id === leadId);

      if (!lead) throw new Error('Lead not found in test repository');

      lead.status = input.status;
      if (input.convertedAt !== undefined) lead.convertedAt = input.convertedAt;
      if (input.closedAt !== undefined) lead.closedAt = input.closedAt;
      lead.updatedAt = input.at;

      const enquiry = enquiries.find((item) => item.id === lead.enquiryId);
      if (enquiry) {
        enquiry.status = input.status;
        enquiry.updatedAt = input.at;
      }

      activities.push({
        id: randomUUID(),
        leadId,
        actorId: input.actorId,
        type: 'STATUS_CHANGE',
        note: input.note,
        dueAt: null,
        completedAt: null,
        createdAt: input.at,
        actor: null,
      });

      return toLeadRecord(lead, true);
    },

    async addActivity(input: NewLeadActivityData) {
      const record: LeadActivityRecord = {
        id: randomUUID(),
        leadId: input.leadId,
        actorId: input.actorId,
        type: input.type,
        note: input.note,
        dueAt: input.dueAt,
        completedAt: input.completedAt,
        createdAt: input.createdAt,
        actor: await resolveUser(input.actorId),
      };

      activities.push(record);
      return structuredClone(record);
    },

    async createNotifications(items: NewNotificationInput[]) {
      notificationStore.add(items, clock());
    },

    async recordAuditLog(entry) {
      auditLogs.push(structuredClone(entry));
    },
  };

  return { enquiryRepository, leadRepository, enquiries, leads, activities, auditLogs };
}

/** Keeps the activity type union referenced by this helper's stored queries. */
export type InMemoryLeadActivityType = ActivityTypeValue;
