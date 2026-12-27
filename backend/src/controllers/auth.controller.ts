import type { RequestHandler } from 'express';
import { sendAccount } from '../lib/sendAccount.js';
import { clearOtherSessionCookie, clearSessionCookie, readOtherSessionTokens, setSessionCookie } from '../lib/sessionCookie.js';
import { addressOf, type Limits } from '../middlewares/limits.js';
import { checkPassword, createAccount } from '../services/auth.service.js';
import { createSession, deleteSessions, openSession } from '../services/session.service.js';
import { loginSchema, registerSchema } from '../validation/auth.schema.js';
import { parse } from '../validation/parse.js';

export const register = (limits: Limits): RequestHandler => async (req, res) => {
  const account = await createAccount(parse(registerSchema, req.body), addressOf(req), limits);
  await deleteSessions(readOtherSessionTokens(req));
  clearOtherSessionCookie(res);
  setSessionCookie(res, await createSession(account.id));
  sendAccount(res, account, 201);
};

export const login = (limits: Limits): RequestHandler => async (req, res) => {
  const account = await checkPassword(parse(loginSchema, req.body), addressOf(req), limits);
  await deleteSessions(readOtherSessionTokens(req));
  clearOtherSessionCookie(res);
  setSessionCookie(res, await openSession(account));
  sendAccount(res, account);
};

export const logout: RequestHandler = async (req, res) => {
  await deleteSessions([req.sessionToken!, ...readOtherSessionTokens(req)]);
  clearSessionCookie(res);
  clearOtherSessionCookie(res);
  res.status(204).end();
};
