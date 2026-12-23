import type { RequestHandler } from 'express';
import { createAccount } from '../services/auth.service.js';
import { registerSchema } from '../validation/auth.schema.js';
import { parse } from '../validation/parse.js';

export const register: RequestHandler = async (req, res) => {
  const { username, locale, theme } = await createAccount(parse(registerSchema, req.body));

  res.status(201).json({ username, locale, theme });
};
