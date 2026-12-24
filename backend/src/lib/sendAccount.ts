import type { Response } from 'express';
import type { AccountInfo } from '../services/session.service.js';

const year = 365 * 24 * 60 * 60 * 1000;

// The one shape of an account in an answer (R-054). The two cookies keep the account's choice in the
// browser, for the screens shown after logout and while the server cannot be asked (ADR-0002).
export function sendAccount(res: Response, { username, locale, theme }: AccountInfo, status = 200) {
  for (const [name, value] of [['locale', locale], ['theme', theme]] as const) {
    res.cookie(name, value, { sameSite: 'lax', path: '/', maxAge: year });
  }
  res.status(status).json({ username, locale, theme });
}
