import type { Request } from 'express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { sendError } from './errors.js';

// One address, or one IPv6 network: its owner could take a new address for every try.
export const addressOf = (req: Request) => ipKeyGenerator(req.ip ?? '');

function requestsPerMinute(limit: number, keyGenerator: (req: Request) => string) {
  return rateLimit({
    windowMs: 60_000,
    limit,
    keyGenerator,
    standardHeaders: false,
    legacyHeaders: false,
    // without TRUST_PROXY the header is ignored on purpose (ADR-0007)
    validate: { xForwardedForHeader: false },
    handler: (_req, res) => sendError(res, 'too_many_requests'),
  });
}

// Every app gets its own counters.
export function createLimits() {
  return {
    requestsPerAddress: requestsPerMinute(600, addressOf),
  };
}

export type Limits = ReturnType<typeof createLimits>;
