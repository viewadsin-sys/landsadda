import {
  adminLeadListQuerySchema,
  agentLeadListQuerySchema,
  createLeadActivitySchema,
  updateLeadStatusSchema,
} from '@landsadda/validation';
import type { Request, Response } from 'express';
import { buildPaginationMeta, sendSuccess } from '../../utils/api-response';
import { asyncHandler } from '../../utils/async-handler';
import type { LeadService } from './leads.types';

function idOf(req: Request): string {
  return String(req.params.id ?? '');
}

export function createLeadsController(service: LeadService) {
  return {
    /** GET /admin/leads */
    listAdmin: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      const { page, limit, ...filters } = adminLeadListQuerySchema.parse(req.query);
      const result = await service.listAdmin(filters, page, limit);
      sendSuccess(res, result.items, 200, {
        pagination: buildPaginationMeta(result.page, result.limit, result.total),
      });
    }),

    /** GET /admin/leads/:id */
    getAdmin: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      sendSuccess(res, await service.getAdminLead(idOf(req)));
    }),

    /** GET /agent/leads */
    listAgent: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      const { page, limit, ...filters } = agentLeadListQuerySchema.parse(req.query);
      const result = await service.listAgent(req.user!, filters, page, limit);
      sendSuccess(res, result.items, 200, {
        pagination: buildPaginationMeta(result.page, result.limit, result.total),
      });
    }),

    /** GET /agent/leads/:id */
    getAgent: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      sendSuccess(res, await service.getAgentLead(req.user!, idOf(req)));
    }),

    /** PATCH /admin/leads/:id/status */
    changeStatus: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      const input = updateLeadStatusSchema.parse(req.body);
      sendSuccess(res, await service.changeStatus(req.user!, idOf(req), input));
    }),

    /** POST /admin/leads/:id/activities */
    addAdminActivity: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      const input = createLeadActivitySchema.parse(req.body);
      const activity = await service.addActivity(req.user!, idOf(req), input, {
        agentOnly: false,
      });
      sendSuccess(res, activity, 201);
    }),

    /** POST /agent/leads/:id/activities */
    addAgentActivity: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      const input = createLeadActivitySchema.parse(req.body);
      const activity = await service.addActivity(req.user!, idOf(req), input, {
        agentOnly: true,
      });
      sendSuccess(res, activity, 201);
    }),
  };
}
