import type {
  EnquiryAdminDetail,
  EnquiryLeadSummary,
  EnquirySummary,
  LeadActivitySummary,
  LeadDetail,
  LeadEnquirySummary,
  LeadSummary,
  LeadUserRef,
  EnquiryCreateResult,
} from '@landsadda/shared-types';
import { toPropertySummary } from '../properties/properties.service';
import type {
  EnquiryRecord,
  LeadActivityRecord,
  LeadEnquiryContactRecord,
  LeadRecord,
  LeadUserRecord,
} from './leads.types';

export function toLeadUserRef(user: LeadUserRecord | null): LeadUserRef | null {
  return user ? { id: user.id, name: user.name, email: user.email } : null;
}

function toEnquiryLeadSummary(lead: LeadRecord | null): EnquiryLeadSummary | null {
  if (!lead) return null;

  return {
    id: lead.id,
    status: lead.status,
    priority: lead.priority,
    assignedAgent: toLeadUserRef(lead.assignedAgent),
  };
}

export function toEnquirySummary(record: EnquiryRecord): EnquirySummary {
  return {
    id: record.id,
    propertyId: record.propertyId,
    propertyReference: record.propertyReference,
    source: record.source,
    status: record.status,
    name: record.name,
    phone: record.phone,
    email: record.email,
    message: record.message,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
    property: record.property ? toPropertySummary(record.property) : null,
    lead: toEnquiryLeadSummary(record.lead),
  };
}

export function toEnquiryCreateResult(record: EnquiryRecord): EnquiryCreateResult {
  if (!record.lead) {
    throw new Error('Enquiry was created without a lead.');
  }

  return {
    id: record.id,
    leadId: record.lead.id,
    propertyId: record.propertyId,
    propertyReference: record.propertyReference,
    source: record.source,
    status: record.status,
    name: record.name,
    email: record.email,
    phone: record.phone,
    message: record.message,
    createdAt: record.createdAt.toISOString(),
  };
}

export function toActivitySummary(record: LeadActivityRecord): LeadActivitySummary {
  return {
    id: record.id,
    leadId: record.leadId,
    actor: toLeadUserRef(record.actor),
    type: record.type,
    note: record.note,
    dueAt: record.dueAt?.toISOString() ?? null,
    completedAt: record.completedAt?.toISOString() ?? null,
    createdAt: record.createdAt.toISOString(),
  };
}

function toContactSummary(record: LeadEnquiryContactRecord): LeadEnquirySummary {
  return {
    id: record.id,
    propertyId: record.propertyId,
    propertyReference: record.propertyReference,
    source: record.source,
    status: record.status,
    name: record.name,
    email: record.email,
    phone: record.phone,
    message: record.message,
    userId: record.userId,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

function contactFromEnquiry(record: EnquiryRecord): LeadEnquiryContactRecord {
  return {
    id: record.id,
    propertyId: record.propertyId,
    propertyReference: record.propertyReference,
    source: record.source,
    status: record.status,
    name: record.name,
    email: record.email,
    phone: record.phone,
    message: record.message,
    userId: record.userId,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

export function toLeadSummary(record: LeadRecord): LeadSummary {
  return {
    id: record.id,
    enquiryId: record.enquiryId,
    propertyId: record.propertyId,
    property: record.property ? toPropertySummary(record.property) : null,
    status: record.status,
    priority: record.priority,
    assignedAgent: toLeadUserRef(record.assignedAgent),
    assignedBy: toLeadUserRef(record.assignedBy),
    assignedAt: record.assignedAt?.toISOString() ?? null,
    convertedAt: record.convertedAt?.toISOString() ?? null,
    closedAt: record.closedAt?.toISOString() ?? null,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

/**
 * Builds the full lead view. A lead loaded through an enquiry has no nested
 * enquiry contact, so the caller passes the enquiry record as a fallback.
 */
export function toLeadDetail(record: LeadRecord, fallbackEnquiry?: EnquiryRecord): LeadDetail {
  const contact = record.enquiry ?? (fallbackEnquiry ? contactFromEnquiry(fallbackEnquiry) : null);

  if (!contact) {
    throw new Error('Lead detail requires the enquiry contact.');
  }

  return {
    ...toLeadSummary(record),
    property:
      record.property || fallbackEnquiry?.property
        ? toPropertySummary((record.property ?? fallbackEnquiry!.property)!)
        : null,
    enquiry: toContactSummary(contact),
    activities: record.activities.map(toActivitySummary),
  };
}

export function toEnquiryAdminDetail(record: EnquiryRecord): EnquiryAdminDetail {
  return {
    id: record.id,
    propertyId: record.propertyId,
    propertyReference: record.propertyReference,
    source: record.source,
    status: record.status,
    name: record.name,
    email: record.email,
    phone: record.phone,
    message: record.message,
    userId: record.userId,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
    property: record.property ? toPropertySummary(record.property) : null,
    user: toLeadUserRef(record.user),
    lead: record.lead ? toLeadDetail(record.lead, record) : null,
  };
}
