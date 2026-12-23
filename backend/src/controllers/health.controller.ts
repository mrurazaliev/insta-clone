import type { RequestHandler } from 'express';
import { checkDatabase } from '../services/health.service.js';

export const getHealth: RequestHandler = async (_req, res) => {
  await checkDatabase();
  res.json({ ok: true });
};
