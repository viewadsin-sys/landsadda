import { createHash } from 'node:crypto';
import { logger } from '../../config/logger';
import { AppError } from '../../utils/app-error';
import { toEnquiryAdminDetail, toEnquiryCreateResult, toEnquirySummary } from './leads.mappers';
import type {
  EnquiryRecord,
  EnquiryService,
  EnquiryServiceOptions,
  NewNotificationInput,
} from './leads.types';

const DEFAULT_DUPLICATE_WINDOW_MINUTES = 10;

function hashValue(prefix: string, value: string): string {
  return createHash('sha256').update(`${prefix}:${value}`).digest('hex');
}

export function createEnquiryService(options: EnquiryServiceOptions): EnquiryService {
  const { repository, propertyRepository } = options;
  const now = options.now ?? ((): Date => new Date());
  const duplicateWindowMinutes =
    options.duplicateWindowMinutes ?? DEFAULT_DUPLICATE_WINDOW_MINUTES;

  const notifyLeads = async (record: EnquiryRecord): Promise<void> => {
    try {
      const recipients = await repository.findLeadRecipientIds();

      if (recipients.length === 0) return;

      const propertyText = record.property ? ` for ${record.property.title}` : '';
      const items: NewNotificationInput[] = recipients.map((userId) => ({
        userId,
        type: 'ENQUIRY_RECEIVED',
        title: 'New enquiry received',
        message: `${record.name} sent an enquiry${propertyText}.`,
        data: {
          enquiryId: record.id,
          leadId: record.lead?.id ?? null,
          propertyId: record.propertyId,
        },
      }));

      await repository.createNotifications(items);
    } catch (error) {
      // A notification failure must not lose a valid enquiry.
      logger.warn({ err: error }, 'Failed to create enquiry notifications');
    }
  };

  const recordAudit = async (
    entry: Parameters<typeof repository.recordAuditLog>[0],
  ): Promise<void> => {
    try {
      await repository.recordAuditLog(entry);
    } catch (error) {
      logger.warn({ err: error }, 'Failed to write enquiry audit log entry');
    }
  };

  return {
    async createEnquiry(input, context, user) {
      if (input.website && input.website.trim() !== '') {
        throw new AppError(400, 'SPAM_DETECTED', 'The submission was flagged as spam.');
      }

      let propertyId: string | null = null;

      if (input.propertyId) {
        const property = await propertyRepository.findPropertyById(input.propertyId);

        if (!property || property.status !== 'PUBLISHED') {
          throw new AppError(404, 'PROPERTY_NOT_FOUND', 'Property was not found.');
        }

        propertyId = property.id;
      }

      const createdAt = now();
      const since = new Date(createdAt.getTime() - duplicateWindowMinutes * 60_000);
      const recent = await repository.findRecentEnquiry({
        email: input.email,
        phone: input.phone,
        propertyId,
        since,
      });

      if (recent) {
        throw new AppError(
          409,
          'DUPLICATE_ENQUIRY',
          'You already sent this enquiry. Please wait before sending another.',
        );
      }

      const record = await repository.createEnquiry({
        name: input.name,
        phone: input.phone,
        email: input.email,
        message: input.message,
        propertyId,
        propertyReference: input.propertyReference ?? null,
        source: input.source,
        userId: user?.id ?? null,
        ipHash: context.ipAddress ? hashValue('enquiry', context.ipAddress) : null,
        userAgent: context.userAgent?.slice(0, 500) ?? null,
        createdAt,
      });

      await notifyLeads(record);

      await recordAudit({
        userId: user?.id ?? null,
        action: 'enquiry.created',
        entityType: 'enquiry',
        entityId: record.id,
        newValues: {
          propertyId: record.propertyId,
          source: record.source,
          leadId: record.lead?.id ?? null,
        },
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        requestId: context.requestId,
      });

      return toEnquiryCreateResult(record);
    },

    async listOwn(user, page, limit) {
      const result = await repository.listEnquiriesForUser(user.id, page, limit);

      return {
        items: result.items.map(toEnquirySummary),
        total: result.total,
        page,
        limit,
      };
    },

    async listAdmin(filters, page, limit) {
      const result = await repository.listEnquiries(filters, page, limit);

      return {
        items: result.items.map(toEnquirySummary),
        total: result.total,
        page,
        limit,
      };
    },

    async getAdminEnquiry(id) {
      const record = await repository.findEnquiryById(id);

      if (!record) {
        throw new AppError(404, 'ENQUIRY_NOT_FOUND', 'Enquiry was not found.');
      }

      return toEnquiryAdminDetail(record);
    },
  };
}
