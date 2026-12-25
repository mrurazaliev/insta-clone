import { timingSafeEqual } from 'node:crypto';
import type { RequestHandler } from 'express';
import { sha256 } from '../lib/sha256.js';
import { sendError } from './errors.js';

// Whoever calls the server past the site could write any address and pass the limits (ADR-0009).
// Without SITE_KEY everybody is answered: so it is on a developer's computer.
export const onlySite: RequestHandler = (req, res, next) => {
  const key = process.env.SITE_KEY;
  const isHealthCheck = req.method === 'GET' && req.path === '/api/health';

  if (!key || isHealthCheck || isSame(req.get('x-site-key') ?? '', key)) return next();
  sendError(res, 'forbidden');
};

// takes the same time for any wrong key, so the key cannot be found letter by letter
const isSame = (a: string, b: string) => timingSafeEqual(Buffer.from(sha256(a)), Buffer.from(sha256(b)));
