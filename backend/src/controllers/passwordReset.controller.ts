import type { RequestHandler } from 'express';
import { addressOf, type Limits } from '../middlewares/limits.js';
import { logger } from '../middlewares/logger.js';
import { allowResetLetter, sendResetLetter, setNewPassword } from '../services/passwordReset.service.js';
import { newPasswordSchema, resetSchema } from '../validation/auth.schema.js';
import { parse } from '../validation/parse.js';

export const postReset = (limits: Limits): RequestHandler => (req, res) => {
  const { email } = parse(resetSchema, req.body);
  allowResetLetter(email, addressOf(req), limits);
  res.status(204).end();

  // only the kind of the error: its text may hold the email
  sendResetLetter(email).catch((err: Error) => logger.error(`A reset letter was not sent: ${err.name}`));
};

export const postNewPassword = (limits: Limits): RequestHandler => async (req, res) => {
  await setNewPassword(parse(newPasswordSchema, req.body), addressOf(req), limits);
  res.status(204).end();
};
