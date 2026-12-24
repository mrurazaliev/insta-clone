import type { RequestHandler } from 'express';
import { sendAccount } from '../lib/sendAccount.js';
import { setSessionCookie } from '../lib/sessionCookie.js';
import { updateAccount } from '../services/account.service.js';
import { extendSession } from '../services/session.service.js';
import { accountSchema } from '../validation/account.schema.js';
import { parse } from '../validation/parse.js';

// The site asks this on every visit, so here the 30 days start again.
export const getAccount: RequestHandler = async (req, res) => {
  await extendSession(req.sessionToken!);
  setSessionCookie(res, req.sessionToken!);
  sendAccount(res, req.account!);
};

// whose account is changed comes from the session, never from the request (R-055)
export const patchAccount: RequestHandler = async (req, res) => {
  sendAccount(res, await updateAccount(req.account!.id, parse(accountSchema, req.body)));
};
