import type {
  ApprovalTypeValue,
  AreaUnitValue,
  EnquirySourceValue,
  LocationTypeValue,
  EnquiryStatusValue,
  FacingValue,
  LeadPriorityValue,
  LeadStatusValue,
  ListingTypeValue,
  PropertyCategoryValue,
  PropertyStatusValue,
} from '@landsadda/shared-types';

export const categoryLabels: Record<PropertyCategoryValue, string> = {
  OPEN_PLOTS: 'Open Plots',
  VILLA_PLOTS: 'Villa Plots',
  VILLAS: 'Villas',
  APARTMENTS: 'Apartments',
  COMMERCIAL_PROPERTIES: 'Commercial Properties',
  AGRICULTURAL_LAND: 'Agricultural Land',
};

export const listingTypeLabels: Record<ListingTypeValue, string> = {
  SALE: 'For Sale',
  RENT: 'For Rent',
};

export const areaUnitLabels: Record<AreaUnitValue, string> = {
  SQ_YARD: 'sq yd',
  SQ_FT: 'sq ft',
  SQ_METER: 'sq m',
  ACRE: 'acres',
  HECTARE: 'hectares',
  GUNTA: 'gunta',
};

export const facingLabels: Record<FacingValue, string> = {
  EAST: 'East',
  WEST: 'West',
  NORTH: 'North',
  SOUTH: 'South',
  NORTH_EAST: 'North East',
  NORTH_WEST: 'North West',
  SOUTH_EAST: 'South East',
  SOUTH_WEST: 'South West',
};

export const approvalTypeLabels: Record<ApprovalTypeValue, string> = {
  HMDA: 'HMDA',
  DTCP: 'DTCP',
  RERA: 'RERA',
  OTHER: 'Other approval',
  NOT_SPECIFIED: 'Not specified',
};

export const locationTypeLabels: Record<LocationTypeValue, string> = {
  COUNTRY: 'Country',
  STATE: 'State',
  DISTRICT: 'District',
  CITY: 'City',
  MANDAL: 'Mandal',
  LOCALITY: 'Locality',
  VILLAGE: 'Village',
  NEIGHBORHOOD: 'Neighbourhood',
};

export const propertyStatusLabels: Record<PropertyStatusValue, string> = {
  DRAFT: 'Draft',
  PENDING_APPROVAL: 'Pending approval',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  PUBLISHED: 'Published',
  SOLD: 'Sold',
  RENTED: 'Rented',
  ARCHIVED: 'Archived',
};

export const enquiryStatusLabels: Record<EnquiryStatusValue, string> = {
  NEW: 'New',
  CONTACTED: 'Contacted',
  FOLLOW_UP: 'Follow up',
  INTERESTED: 'Interested',
  CONVERTED: 'Converted',
  CLOSED: 'Closed',
};

export const leadStatusLabels: Record<LeadStatusValue, string> = {
  NEW: 'New',
  CONTACTED: 'Contacted',
  FOLLOW_UP: 'Follow up',
  INTERESTED: 'Interested',
  CONVERTED: 'Converted',
  CLOSED: 'Closed',
};

export const leadPriorityLabels: Record<LeadPriorityValue, string> = {
  LOW: 'Low',
  MEDIUM: 'Medium',
  HIGH: 'High',
  URGENT: 'Urgent',
};

export const enquirySourceLabels: Record<EnquirySourceValue, string> = {
  PROPERTY_PAGE: 'Property page',
  CONTACT_PAGE: 'Contact page',
  HOMEPAGE_CTA: 'Homepage',
  WHATSAPP: 'WhatsApp',
  PHONE: 'Phone',
  WALK_IN: 'Walk in',
  REFERRAL: 'Referral',
  OTHER: 'Other',
};

const numberFormatter = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });

export function formatNumber(value: number): string {
  return numberFormatter.format(value);
}

/** Compact Indian price label such as ₹45 L or ₹4.5 Cr. */
export function formatPrice(value: number): string {
  if (!Number.isFinite(value)) return '₹0';

  if (value >= 1_00_00_000) {
    const crore = value / 1_00_00_000;
    return `₹${trimZero(crore.toFixed(2))} Cr`;
  }

  if (value >= 1_00_000) {
    const lakh = value / 1_00_000;
    return `₹${trimZero(lakh.toFixed(2))} L`;
  }

  return `₹${formatNumber(value)}`;
}

function trimZero(value: string): string {
  return value.replace(/\.?0+$/, '');
}

/** Full price with Indian digit grouping, such as ₹45,00,000. */
export function formatFullPrice(value: number): string {
  return `₹${formatNumber(value)}`;
}

export function formatArea(area: number, unit: AreaUnitValue): string {
  const label = areaUnitLabels[unit] ?? unit;
  return `${formatNumber(area)} ${label}`;
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';

  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';

  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'UTC',
  }).format(date);
}

export function truncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return `${text.slice(0, Math.max(0, maxLength - 1)).trimEnd()}…`;
}

export function titleCase(value: string): string {
  return value
    .toLowerCase()
    .split(/[_\s]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

/** Builds a concise meta description from free text. */
export function metaDescription(text: string, maxLength = 158): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLength) return clean;

  const cut = clean.slice(0, maxLength);
  const lastSpace = cut.lastIndexOf(' ');
  return `${cut.slice(0, lastSpace > 80 ? lastSpace : maxLength).trimEnd()}…`;
}
