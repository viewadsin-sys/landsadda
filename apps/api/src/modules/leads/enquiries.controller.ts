import {
  adminEnquiryListQuerySchema,
  assignLeadSchema,
  createEnquirySchema,
  enquiryListQuerySchema,
} from '@landsadda/validation';
import type { Request, Response } from 'express';
import { buildPaginationMeta, sendSuccess } from '../../utils/api-response';
import { asyncHandler } from '../../utils/async-handler';
import { buildRequestContext } from '../auth/auth.controller';
import type { EnquiryService, LeadService } from './leads.types';

function idOf(req: Request): string {
  return String(req.params.id ?? '');
}

export function createEnquiriesController(service: EnquiryService, leadService: LeadService) {
  return {
    /** POST /enquiries - public form, optional signed-in visitor. */
    create: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      const input = createEnquirySchema.parse(req.body);
      const result = await service.createEnquiry(
        input,
        buildRequestContext(req, res),
        req.user ?? null,
      );
      sendSuccess(res, result, 201);
    }),

    /** GET /users/me/enquiries */
    listOwn: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      const query = enquiryListQuerySchema.parse(req.query);
      const result = await service.listOwn(req.user!, query.page, query.limit);
      sendSuccess(res, result.items, 200, {
        pagination: buildPaginationMeta(result.page, result.limit, result.total),
      });
    }),

    /** GET /admin/enquiries */
    listAdmin: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      const { page, limit, ...filters } = adminEnquiryListQuerySchema.parse(req.query);
      const result = await service.listAdmin(filters, page, limit);
      sendSuccess(res, result.items, 200, {
        pagination: buildPaginationMeta(result.page, result.limit, result.total),
      });
    }),

    /** GET /admin/enquiries/:id */
    getAdmin: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      sendSuccess(res, await service.getAdminEnquiry(idOf(req)));
    }),

    /** POST /admin/enquiries/:id/assign - assigns the lead of this enquiry. */
    assign: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      const input = assignLeadSchema.parse(req.body);
      sendSuccess(res, await leadService.assignLead(req.user!, idOf(req), input));
    }),
  };
}
