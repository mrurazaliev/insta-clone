import type { RequestHandler } from 'express';
import { readAbout } from '../services/about.service.js';
import { parse } from '../validation/parse.js';
import { usernameSchema } from '../validation/profile.schema.js';

export const getAbout: RequestHandler<{ username: string }> = async (req, res) => {
  res.json(await readAbout(parse(usernameSchema, req.params.username), req.account!.id));
};
