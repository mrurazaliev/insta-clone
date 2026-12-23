import type { Express } from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/prisma.js';
import { getAccount, login, setCookie, signUp } from './helpers.js';

const app = createApp();

const patch = (target: Express, cookie: string, body: object) => request(target).patch('/api/account').set('Cookie', cookie).send(body);
const row = (username: string) => prisma.account.findUnique({ where: { username }, select: { locale: true, theme: true } });

it('[002-AC39] the chosen language and theme are saved', async () => {
  const { body, cookie } = await signUp(app);

  const locale = await patch(app, cookie, { locale: 'ru' });
  const theme = await patch(app, cookie, { theme: 'dark' });

  expect(locale.body).toEqual({ username: body.username, locale: 'ru', theme: 'device' });
  expect(theme.body).toEqual({ username: body.username, locale: 'ru', theme: 'dark' });
  expect(setCookie(theme, 'theme').pair).toBe('theme=dark');
  expect(await row(body.username)).toEqual({ locale: 'ru', theme: 'dark' });
});

it('[002-AC39] unknown values change nothing', async () => {
  const { body, cookie } = await signUp(app);

  for (const change of [{}, { locale: 'de' }, { theme: 'pink' }, { username: 'other' }]) {
    expect((await patch(app, cookie, change)).status).toBe(400);
  }
  expect(await row(body.username)).toEqual({ locale: 'en', theme: 'device' });
});

it('[002-AC54] another account named in the request stays as it was', async () => {
  const me = await signUp(app);
  const other = await signUp(app);
  const { id } = await prisma.account.findUniqueOrThrow({ where: { username: other.body.username }, select: { id: true } });

  const res = await patch(app, me.cookie, { locale: 'ru', id, accountId: id, username: other.body.username });

  expect(res.body.username).toBe(me.body.username);
  expect(await row(other.body.username)).toEqual({ locale: 'en', theme: 'device' });
  expect(await row(me.body.username)).toEqual({ locale: 'ru', theme: 'device' });
});

describe('[002-AC55] an answer says only username, language and theme', () => {
  it('after registration, login, reading and changing', async () => {
    const { body, res, cookie } = await signUp(app);
    const answers = [res, await login(app, body.email), await getAccount(app, cookie), await patch(app, cookie, { theme: 'light' })];

    for (const answer of answers) {
      expect(Object.keys(answer.body).sort()).toEqual(['locale', 'theme', 'username']);
      expect(answer.text).not.toContain(body.email);
    }
  });
});
