import type { RequestHandler } from 'express';
import { sendAccount } from '../lib/sendAccount.js';
import { setSessionCookie } from '../lib/sessionCookie.js';
import { createAccount } from '../services/auth.service.js';
import { createSession } from '../services/session.service.js';
import { registerSchema } from '../validation/auth.schema.js';
import { parse } from '../validation/parse.js';

export const register: RequestHandler = async (req, res) => {
  const account = await createAccount(parse(registerSchema, req.body));
  setSessionCookie(res, await createSession(account.id));
  sendAccount(res, account, 201);
};
