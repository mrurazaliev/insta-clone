import { randomBytes } from 'node:crypto';
import type { Express } from 'express';
import request from 'supertest';

export const password = 'correct horse';

// every test has its own account, so tests do not disturb each other
export const uniqueName = () => 'u' + randomBytes(6).toString('hex');

export function newAccount(changes: Record<string, unknown> = {}) {
  const username = uniqueName();
  return { email: `${username}@example.com`, username, password, locale: 'en', theme: 'device', ...changes };
}

// a different visitor each time (believed only with TRUST_PROXY=1)
export const uniqueAddress = () => `10.${[...randomBytes(3)].join('.')}`;

export const register = (app: Express, body: object, address = uniqueAddress()) =>
  request(app).post('/api/auth/register').set('X-Forwarded-For', address).send(body);

// the "name=value" part of a cookie the server set, or its whole line with the attributes
export function setCookie(res: { headers: Record<string, unknown> }, name: string) {
  const all = (res.headers['set-cookie'] ?? []) as string[];
  const line = all.find((cookie) => cookie.startsWith(`${name}=`)) ?? '';
  return { line, pair: line.split(';')[0] ?? '' };
}

// a new account that is logged in
export async function signUp(app: Express, changes: Record<string, unknown> = {}) {
  const body = newAccount(changes);
  const res = await register(app, body);
  return { body, res, cookie: setCookie(res, 'session').pair };
}

// looks like a session, so the server has to ask the database about it
export const unknownSession = `session=${'a'.repeat(43)}`;

export const getAccount = (app: Express, cookie: string) => request(app).get('/api/account').set('Cookie', cookie);

export const login = (app: Express, name: string, pass = password) =>
  request(app).post('/api/auth/login').send({ login: name, password: pass });

export const logout = (app: Express, cookie: string) => request(app).post('/api/auth/logout').set('Cookie', cookie);
