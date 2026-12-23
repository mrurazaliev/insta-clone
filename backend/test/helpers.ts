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

export const register = (app: Express, body: object) => request(app).post('/api/auth/register').send(body);
