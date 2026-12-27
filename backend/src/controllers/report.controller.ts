import type { RequestHandler } from 'express';
import { reportPost } from '../services/report.service.js';
import { parse } from '../validation/parse.js';
import { reportSchema } from '../validation/report.schema.js';

// the person comes from the session, never from the request (R-055)
export const putReport: RequestHandler<{ id: string }> = async (req, res) => {
  const { reason } = parse(reportSchema, req.body);
  await reportPost(req.account!.id, req.params.id, reason);
  res.status(204).end();
};
