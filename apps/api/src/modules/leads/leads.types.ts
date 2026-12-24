import type {
  ActivityTypeValue,
  EnquiryAdminDetail,
  EnquiryCreateResult,
  EnquirySourceValue,
  EnquiryStatusValue,
  EnquirySummary,
  LeadActivitySummary,
  LeadDetail,
  LeadPriorityValue,
  LeadStatusValue,
  LeadSummary,
  NotificationTypeValue,
} from '@landsadda/shared-types';
import type {
  CreateEnquiryInput,
  CreateLeadActivityInput,
  UpdateLeadStatusInput,
} from '@landsadda/validation';
import type { AuditLogEntry, AuthenticatedUser, RequestContext } from '../auth/auth.types';
import type { AssignableUser, PropertyRecord, PropertyRepository } from '../properties/properties.types';

export interface LeadUserRecord {
  id: string;
  name: string;
  email: string;
}

export interface LeadActivityRecord {
  id: string;
  leadId: string;
  actorId: string | null;
  type: ActivityTypeValue;
  note: string | null;
  dueAt: Date | null;
  completedAt: Date | null;
  createdAt: Date;
  actor: LeadUserRecord | null;
}

export interface LeadEnquiryContactRecord {
  id: string;
  propertyId: string | null;
  propertyReference: string | null;
  source: EnquirySourceValue;
  status: EnquiryStatusValue;
  name: string;
  email: string;
  phone: string;
  message: string;
  userId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface LeadRecord {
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
  assignedAgent: LeadUserRecord | null;
  assignedBy: LeadUserRecord | null;
  property: PropertyRecord | null;
  /** Present when the lead was loaded from the lead side (admin/agent lead endpoints). */
  enquiry: LeadEnquiryContactRecord | null;
  activities: LeadActivityRecord[];
}

export interface EnquiryRecord {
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
  property: PropertyRecord | null;
  user: LeadUserRecord | null;
  lead: LeadRecord | null;
}

export interface NewNotificationInput {
  userId: string;
  type: NotificationTypeValue;
  title: string;
  message: string;
  data?: Record<string, unknown> | null;
}

export interface CreateEnquiryData {
  name: string;
  phone: string;
  email: string;
  message: string;
  propertyId: string | null;
  propertyReference: string | null;
  source: EnquirySourceValue;
  userId: string | null;
  ipHash: string | null;
  userAgent: string | null;
  createdAt: Date;
}

export interface RecentEnquiryLookup {
  email: string;
  phone: string;
  propertyId: string | null;
  since: Date;
}

export interface EnquiryListFilters {
  q?: string;
  status?: EnquiryStatusValue;
  source?: EnquirySourceValue;
  propertyId?: string;
  from?: Date;
  to?: Date;
}

export interface LeadListFilters {
  q?: string;
  status?: LeadStatusValue;
  priority?: LeadPriorityValue;
  propertyId?: string;
  from?: Date;
  to?: Date;
  /** Restricts results to one agent. Used by the agent endpoints. */
  assignedAgentId?: string;
  /** When true, only leads with no assigned agent are returned. */
  unassigned?: boolean;
}

export interface AssignLeadData {
  assignedAgentId: string | null;
  assignedById: string;
  priority?: LeadPriorityValue;
  at: Date;
  activityNote: string;
}

export interface UpdateLeadStatusData {
  status: LeadStatusValue;
  actorId: string;
  note: string;
  at: Date;
  /** Undefined keeps the stored value. Null clears it. */
  convertedAt?: Date | null;
  closedAt?: Date | null;
}

export interface NewLeadActivityData {
  leadId: string;
  actorId: string;
  type: ActivityTypeValue;
  note: string | null;
  dueAt: Date | null;
  completedAt: Date | null;
  createdAt: Date;
}

export interface EnquiryRepository {
  /** Returns the id of a recent enquiry from the same contact, or null. */
  findRecentEnquiry(lookup: RecentEnquiryLookup): Promise<string | null>;
  /** Creates the enquiry and its lead in one step. */
  createEnquiry(data: CreateEnquiryData): Promise<EnquiryRecord>;
  /** Active users whose roles can read leads. */
  findLeadRecipientIds(): Promise<string[]>;
  createNotifications(items: NewNotificationInput[]): Promise<void>;
  findEnquiryById(id: string): Promise<EnquiryRecord | null>;
  listEnquiriesForUser(
    userId: string,
    page: number,
    limit: number,
  ): Promise<{ items: EnquiryRecord[]; total: number }>;
  listEnquiries(
    filters: EnquiryListFilters,
    page: number,
    limit: number,
  ): Promise<{ items: EnquiryRecord[]; total: number }>;
  recordAuditLog(entry: AuditLogEntry): Promise<void>;
}

export interface LeadRepository {
  listLeads(
    filters: LeadListFilters,
    page: number,
    limit: number,
  ): Promise<{ items: LeadRecord[]; total: number }>;
  findLeadById(id: string): Promise<LeadRecord | null>;
  /** Returns the lead that belongs to an enquiry, or null. */
  findLeadByEnquiryId(enquiryId: string): Promise<LeadRecord | null>;
  findUserById(userId: string): Promise<AssignableUser | null>;
  assignLead(leadId: string, data: AssignLeadData): Promise<LeadRecord>;
  updateLeadStatus(leadId: string, data: UpdateLeadStatusData): Promise<LeadRecord>;
  addActivity(data: NewLeadActivityData): Promise<LeadActivityRecord>;
  createNotifications(items: NewNotificationInput[]): Promise<void>;
  recordAuditLog(entry: AuditLogEntry): Promise<void>;
}

export interface EnquiryServiceOptions {
  repository: EnquiryRepository;
  propertyRepository: PropertyRepository;
  duplicateWindowMinutes?: number;
  now?: () => Date;
}

export interface EnquiryListPage {
  items: EnquirySummary[];
  total: number;
  page: number;
  limit: number;
}

export interface EnquiryService {
  createEnquiry(
    input: CreateEnquiryInput,
    context: RequestContext,
    user: AuthenticatedUser | null,
  ): Promise<EnquiryCreateResult>;
  listOwn(user: AuthenticatedUser, page: number, limit: number): Promise<EnquiryListPage>;
  listAdmin(filters: EnquiryListFilters, page: number, limit: number): Promise<EnquiryListPage>;
  getAdminEnquiry(id: string): Promise<EnquiryAdminDetail>;
}

export interface LeadServiceOptions {
  repository: LeadRepository;
  now?: () => Date;
}

export interface LeadListPage {
  items: LeadSummary[];
  total: number;
  page: number;
  limit: number;
}

export interface LeadService {
  listAdmin(
    filters: LeadListFilters,
    page: number,
    limit: number,
  ): Promise<LeadListPage>;
  getAdminLead(id: string): Promise<LeadDetail>;
  listAgent(
    agent: AuthenticatedUser,
    filters: Omit<LeadListFilters, 'assignedAgentId' | 'unassigned'>,
    page: number,
    limit: number,
  ): Promise<LeadListPage>;
  getAgentLead(agent: AuthenticatedUser, id: string): Promise<LeadDetail>;
  assignLead(
    actor: AuthenticatedUser,
    enquiryId: string,
    input: { agentId: string | null; priority?: LeadPriorityValue },
  ): Promise<LeadDetail>;
  changeStatus(
    actor: AuthenticatedUser,
    leadId: string,
    input: UpdateLeadStatusInput,
  ): Promise<LeadDetail>;
  addActivity(
    actor: AuthenticatedUser,
    leadId: string,
    input: CreateLeadActivityInput,
    scope: { agentOnly: boolean },
  ): Promise<LeadActivitySummary>;
}
