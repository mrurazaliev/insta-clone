import type { RequestHandler } from 'express';
import { findUsernames } from '../services/account.service.js';
import { usernamesSchema } from '../validation/account.schema.js';
import { parse } from '../validation/parse.js';

export const getUsernames: RequestHandler = async (req, res) => {
  res.json({ usernames: await findUsernames(req.account!.id, parse(usernamesSchema, req.query)) });
};
