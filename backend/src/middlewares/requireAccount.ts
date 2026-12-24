import type { RequestHandler } from 'express';
import { readSessionToken } from '../lib/sessionCookie.js';
import { findSessionAccount, type AccountInfo } from '../services/session.service.js';
import { sendError } from './errors.js';

// Who is asking. The author of an action is taken from here and nowhere else (R-055).
declare module 'express-serve-static-core' {
  interface Request {
    account?: AccountInfo;
    sessionToken?: string;
  }
}

export const requireAccount: RequestHandler = async (req, res, next) => {
  const token = readSessionToken(req);
  const account = token ? await findSessionAccount(token) : null;
  if (!account) return sendError(res, 'login_required');

  req.account = account;
  req.sessionToken = token;
  next();
};
