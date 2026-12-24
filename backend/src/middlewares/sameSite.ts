import type { Request, RequestHandler } from 'express';
import { sendError } from './errors.js';

const reads = new Set(['GET', 'HEAD', 'OPTIONS']);

// A change is accepted only from our own pages (R-059). A request without these headers
// does not come from a browser, so there is nobody's cookie to misuse.
export const sameSite: RequestHandler = (req, res, next) => {
  if (reads.has(req.method) || fromOurPages(req)) return next();
  sendError(res, 'forbidden');
};

function fromOurPages(req: Request) {
  const site = req.get('sec-fetch-site');
  if (site) return site === 'same-origin' || site === 'none';

  // an older browser sends only Origin; the site tells us its own address in X-Forwarded-Host
  const origin = req.get('origin');
  if (!origin) return true;

  return URL.parse(origin)?.host === (req.get('x-forwarded-host') ?? req.get('host'));
}
