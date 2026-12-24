import type { RequestHandler } from 'express';

// The hosting asks this every few seconds. The database is not asked, so that it can sleep (ADR-0008).
export const getHealth: RequestHandler = (_req, res) => {
  res.json({ ok: true });
};
