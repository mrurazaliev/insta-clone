import type { Request } from 'express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { AttemptLimit } from '../lib/attemptLimit.js';
import { sha256 } from '../lib/sha256.js';
import { sendError } from './errors.js';

// One address, or one IPv6 network: its owner could take a new address for every try.
export const addressOf = (req: Request) => ipKeyGenerator(req.ip ?? '');

// The key of `wrongByLogin`: a hash, so that very long logins do not fill the memory.
export const loginKey = (address: string, login: string) => `${address} ${sha256(login)}`;

function requestsPerMinute(limit: number, keyGenerator: (req: Request) => string, windowMs = 60_000) {
  return rateLimit({
    windowMs,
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
const quarterHour = 15 * 60_000;

export function createLimits() {
  return {
    requestsPerAddress: requestsPerMinute(600, addressOf),
    // used after requireAccount
    requestsPerAccount: requestsPerMinute(300, (req) => req.account!.id),
    likesPerAddress: requestsPerMinute(180, addressOf),
    likesPerAccount: requestsPerMinute(60, (req) => req.account!.id),
    commentsPerAddress: requestsPerMinute(60, addressOf),
    commentsPerAccount: requestsPerMinute(20, (req) => req.account!.id),
    messagesPerAddress: requestsPerMinute(180, addressOf),
    messagesPerAccount: requestsPerMinute(60, (req) => req.account!.id),
    reactionsPerAddress: requestsPerMinute(180, addressOf),
    reactionsPerAccount: requestsPerMinute(60, (req) => req.account!.id),
    callsPerAddress: requestsPerMinute(30, addressOf),
    callsPerAccount: requestsPerMinute(10, (req) => req.account!.id),
    // an hour, not a minute
    notesPerAccount: requestsPerMinute(20, (req) => req.account!.id, 60 * 60_000),
    // wrong passwords: 5 for one login, 20 for all of them, then closed for 15 minutes
    wrongByLogin: new AttemptLimit(5, quarterHour, quarterHour),
    wrongByAddress: new AttemptLimit(20, quarterHour, quarterHour),
    accountsByAddress: new AttemptLimit(20, 60 * 60_000),
    // letters with a link to a new password, and links that do not work (043)
    resetsByEmail: new AttemptLimit(3, 60 * 60_000),
    resetsByAddress: new AttemptLimit(10, 60 * 60_000),
    wrongResets: new AttemptLimit(20, quarterHour, quarterHour),
  };
}

export type Limits = ReturnType<typeof createLimits>;
