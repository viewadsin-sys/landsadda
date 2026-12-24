import type { EnquiryCreateResult } from '@landsadda/shared-types';
import type { CreateEnquiryInput } from '@landsadda/validation';
import { apiRequest } from '../../lib/api-client';

/** Sends a public enquiry to POST /enquiries. */
export async function submitEnquiry(input: CreateEnquiryInput): Promise<EnquiryCreateResult> {
  return apiRequest<EnquiryCreateResult>('/enquiries', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}
