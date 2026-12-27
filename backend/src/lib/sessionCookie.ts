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

export function readOtherSessionTokens(req: Request) {
  const pair = (req.headers.cookie ?? '').split(';').find((part) => part.trim().startsWith('others='));
  const tokens = pair?.trim().slice('others='.length).split('.') ?? [];
  return [...new Set(tokens.filter((token) => /^[A-Za-z0-9_-]{43}$/.test(token)))];
}

export function setOtherSessionCookie(res: Response, tokens: string[]) {
  if (tokens.length) res.cookie('others', tokens.join('.'), { ...options, maxAge: sessionLifetime });
  else clearOtherSessionCookie(res);
}

export function clearOtherSessionCookie(res: Response) {
  res.clearCookie('others', options);
}
