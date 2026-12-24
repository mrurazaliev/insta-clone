import type { CookieOptions, Request, Response } from 'express';
import { sessionLifetime } from '../services/session.service.js';

// scripts cannot read it, it goes only over HTTPS (and localhost), not with foreign requests (R-056)
const options: CookieOptions = { httpOnly: true, secure: true, sameSite: 'lax', path: '/' };

export function readSessionToken(req: Request) {
  const pair = (req.headers.cookie ?? '').split(';').find((part) => part.trim().startsWith('session='));
  return pair?.trim().slice('session='.length);
}

export function setSessionCookie(res: Response, token: string) {
  res.cookie('session', token, { ...options, maxAge: sessionLifetime });
}

export function clearSessionCookie(res: Response) {
  res.clearCookie('session', options);
}
