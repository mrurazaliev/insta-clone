import type { Express } from 'express';
import request from 'supertest';
import { createHash } from 'node:crypto';
import { password } from './helpers.js';

export const tokenHash = (token: string) => createHash('sha256').update(token).digest('hex');
export const cookieValue = (cookies: string, name: string) =>
  cookies.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${name}=`))?.slice(name.length + 1) ?? '';

export function withCookies(before: string, res: { headers: Record<string, unknown> }) {
  const pairs = new Map(before.split(';').filter(Boolean).map((part) => {
    const [name, ...value] = part.trim().split('=');
    return [name!, value.join('=')];
  }));
  for (const line of (res.headers['set-cookie'] ?? []) as string[]) {
    const [name, ...value] = line.split(';')[0]!.split('=');
    if (value.join('=')) pairs.set(name!, value.join('='));
    else pairs.delete(name!);
  }
  return [...pairs].map(([name, value]) => `${name}=${value}`).join('; ');
}

export const listAccounts = (app: Express, cookies: string) => request(app).get('/api/auth/accounts').set('Cookie', cookies);
export const addAccount = (app: Express, cookies: string, login: string, pass = password) =>
  request(app).post('/api/auth/accounts').set('Cookie', cookies).send({ login, password: pass });
