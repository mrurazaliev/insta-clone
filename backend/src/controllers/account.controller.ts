import type { RequestHandler } from 'express';
import { sendAccount } from '../lib/sendAccount.js';
import { setSessionCookie } from '../lib/sessionCookie.js';
import { extendSession } from '../services/session.service.js';

// The site asks this on every visit, so here the 30 days start again.
export const getAccount: RequestHandler = async (req, res) => {
  await extendSession(req.sessionToken!);
  setSessionCookie(res, req.sessionToken!);
  sendAccount(res, req.account!);
};
