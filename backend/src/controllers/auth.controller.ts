import type { RequestHandler } from 'express';
import { sendAccount } from '../lib/sendAccount.js';
import { clearSessionCookie, setSessionCookie } from '../lib/sessionCookie.js';
import { checkPassword, createAccount } from '../services/auth.service.js';
import { createSession, deleteSession } from '../services/session.service.js';
import { loginSchema, registerSchema } from '../validation/auth.schema.js';
import { parse } from '../validation/parse.js';

export const register: RequestHandler = async (req, res) => {
  const account = await createAccount(parse(registerSchema, req.body));
  setSessionCookie(res, await createSession(account.id));
  sendAccount(res, account, 201);
};

export const login: RequestHandler = async (req, res) => {
  const account = await checkPassword(parse(loginSchema, req.body));
  setSessionCookie(res, await createSession(account.id));
  sendAccount(res, account);
};

export const logout: RequestHandler = async (req, res) => {
  await deleteSession(req.sessionToken!);
  clearSessionCookie(res);
  res.status(204).end();
};
