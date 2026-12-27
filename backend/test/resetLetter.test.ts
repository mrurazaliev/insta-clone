import type { Express } from 'express';
import request from 'supertest';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { logger } from '../src/middlewares/logger.js';
import { prisma } from '../src/prisma.js';
import { sendResetLetter } from '../src/services/passwordReset.service.js';
import { login, newAccount, register, signUp, uniqueAddress, uniqueName } from './helpers.js';
import { askLetter, fakeMail, mailKey, mailSettings, siteUrl, tokenFor, tokenIn } from './mail.js';

let app: Express;

beforeEach(() => {
  vi.stubEnv('TRUST_PROXY', '1');
  mailSettings();
  app = createApp();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const stranger = () => `${uniqueName()}@example.com`;

for (const [locale, subject] of [['en', 'Insta Clone: new password'], ['ru', 'Insta Clone: новый пароль']] as const) {
  it(`[043-AC2] one letter with a link, in the language of the account (${locale})`, async () => {
    const mail = fakeMail();
    const { body } = await signUp(app, { locale });

    // capitals and spaces do not matter, as at login
    expect((await askLetter(app, ` ${body.email.toUpperCase()} `)).status).toBe(204);
    await vi.waitFor(() => expect(mail.letters()).toHaveLength(1));

    const [letter] = mail.letters();
    expect(letter).toMatchObject({ sender: { name: 'Insta Clone', email: 'letters@example.com' }, to: [{ email: body.email }], subject });
    expect(letter!.textContent).toContain(`${siteUrl}/reset/new#${tokenIn(letter!)}`);
    expect(letter!.textContent).toContain('Insta Clone');
    expect(/[а-я]/i.test(letter!.textContent)).toBe(locale === 'ru');
    expect(JSON.stringify(letter)).not.toMatch(/instagram/i);
    expect(letter!.textContent).not.toContain(body.username);
    // no HTML: no pictures and nothing that follows the person
    expect(Object.keys(letter!)).not.toContain('htmlContent');
  });
}

it('[043-AC3] the same answer with an account and without, before the account is looked for', async () => {
  const { body } = await signUp(app);
  let release = () => {};
  const mail = fakeMail(() => new Promise((resolve) => (release = () => resolve(new Response('{}', { status: 201 })))));
  const find = vi.spyOn(prisma.account, 'findUnique');
  const answered: number[] = [];

  const known = await askLetter(app, body.email).expect(() => answered.push(find.mock.calls.length));
  const unknown = await askLetter(app, stranger());

  const seen = ({ status, text, headers }: typeof known) => [status, text, Object.keys(headers).filter((name) => name !== 'date')];
  expect(seen(unknown)).toEqual(seen(known));
  expect(known.status).toBe(204);
  // the mail service is still silent, and the answer has already come
  await vi.waitFor(() => expect(mail.send).toHaveBeenCalledTimes(1));
  release();
});

it('[043-AC3] a slow database does not make the answer later', async () => {
  fakeMail();
  let release = () => {};
  vi.spyOn(prisma.account, 'findUnique').mockReturnValueOnce(new Promise((resolve) => (release = () => resolve(null))) as never);

  expect((await askLetter(app, stranger())).status).toBe(204);
  release();
});

it('[043-AC4] three letters an hour to one email, with an account or without', async () => {
  const mail = fakeMail();
  const { body } = await signUp(app);
  const ask = async (email: string) => {
    const answers = [];
    for (let i = 0; i < 4; i++) {
      const res = await askLetter(app, email);
      answers.push([res.status, res.body]);
    }
    return answers;
  };

  const known = await ask(body.email);
  expect(known.map(([status]) => status)).toEqual([204, 204, 204, 429]);
  expect(known[3]![1]).toEqual({ code: 'too_many_attempts', message: 'Too many attempts', minutes: 60 });
  expect(await ask(stranger())).toEqual(known);
  await vi.waitFor(() => expect(mail.lettersTo(body.email)).toHaveLength(3));

  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(Date.now() + 60 * 60_000);
  expect((await askLetter(app, body.email)).status).toBe(204);
});

it('[043-AC4] ten requests an hour from one address', async () => {
  fakeMail();
  const address = uniqueAddress();
  for (let i = 0; i < 10; i++) expect((await askLetter(app, stranger(), address)).status).toBe(204);

  expect((await askLetter(app, stranger(), address)).status).toBe(429);
  expect((await askLetter(app, stranger())).status).toBe(204);
});

it('[043-AC4] through Vercel the address of the person is counted, through Render a made-up one is not', async () => {
  vi.stubEnv('TRUST_PROXY', '6');
  const published = createApp();
  fakeMail();
  const statusFrom = async (addresses: string) => (await askLetter(published, stranger(), addresses)).status;
  // what the published server really gets: 4 addresses through Vercel, 6 through the site on Render (render.yaml)
  const vercel = (person: string) => `${person}, 10.1.1.1, 10.1.1.2, 10.1.1.3`;
  const render = (person: string) => `${person}, 10.2.2.1, 10.2.2.2, 10.2.2.3, 10.2.2.4, 10.2.2.5`;

  for (const through of [vercel, render]) {
    const person = uniqueAddress();
    for (let i = 0; i < 10; i++) expect(await statusFrom(through(person))).toBe(204);
    expect(await statusFrom(through(person))).toBe(429);
    expect(await statusFrom(through(uniqueAddress()))).toBe(204);
  }
  const forger = uniqueAddress();
  for (let i = 0; i < 10; i++) await statusFrom(`${uniqueAddress()}, ${render(forger)}`);
  expect(await statusFrom(`${uniqueAddress()}, ${render(forger)}`)).toBe(429);
});

for (const name of ['BREVO_API_KEY', 'MAIL_FROM', 'SITE_URL']) {
  it(`[043-AC5] without ${name} the server works and says that letters are off`, async () => {
    vi.stubEnv(name, ' ');
    const mail = fakeMail();
    const { body } = await signUp(app);

    for (const email of [body.email, stranger()]) {
      const res = await askLetter(app, email);
      expect([res.status, res.body.code]).toEqual([503, 'mail_off']);
    }
    expect((await login(app, body.email)).status).toBe(200);
    expect(mail.send).not.toHaveBeenCalled();
  });
}

it('[043-AC5] the published server starts without the settings of the mail', async () => {
  const { missingSettings } = await import('../src/settings.js');
  vi.stubEnv('NODE_ENV', 'production');
  for (const name of ['BREVO_API_KEY', 'MAIL_FROM', 'SITE_URL']) vi.stubEnv(name, '');

  expect(missingSettings()).not.toEqual(expect.arrayContaining([expect.stringMatching(/BREVO|MAIL|SITE_URL/)]));
});

it('[043-AC6] a demo account and an unknown email get no letter', async () => {
  const mail = fakeMail();
  const username = uniqueName();
  // the way the demo makes them: such an email does not pass the form of a real mailbox either
  const demo = newAccount({ username, email: `${username}@demo.invalid` });
  expect((await register(app, demo)).status).toBe(201);

  expect((await askLetter(app, demo.email)).status).toBe(204);
  await sendResetLetter(demo.email);
  await sendResetLetter(stranger());

  expect(mail.send).not.toHaveBeenCalled();
  expect(await prisma.passwordReset.count({ where: { account: { username } } })).toBe(0);
});

it('[043-AC7] the headers of the request do not change the link', async () => {
  const mail = fakeMail();
  const { body } = await signUp(app);

  await request(app)
    .post('/api/auth/reset')
    .set({ 'X-Forwarded-For': uniqueAddress(), 'X-Forwarded-Host': 'evil.example' })
    .set('Host', 'evil.example')
    .send({ email: body.email });
  // refused by sameSite or not, no letter may name the other host
  await sendResetLetter(body.email);

  for (const letter of mail.letters()) {
    expect(letter.textContent).toContain(`${siteUrl}/reset/new#`);
    expect(JSON.stringify(letter)).not.toContain('evil');
  }
});

it('[043-AC8] the database has only the hash, the log neither the secret, the email nor the key', async () => {
  const lines: unknown[] = [];
  for (const level of ['info', 'warn', 'error'] as const) {
    vi.spyOn(logger, level).mockImplementation((...args: unknown[]) => {
      lines.push(...args.map((arg) => (arg instanceof Error ? `${arg.message} ${arg.stack}` : arg)));
    });
  }
  let status = 201;
  const mail = fakeMail(async () => new Response('{"message":"bad key"}', { status }));
  const { body } = await signUp(app);

  const token = await tokenFor(app, body.email, mail);
  status = 401;
  await sendResetLetter(body.email);
  const row = await prisma.passwordReset.findFirstOrThrow({ where: { account: { email: body.email } } });

  expect(JSON.stringify(row)).not.toContain(tokenIn(mail.letters().at(-1)!));
  const log = JSON.stringify(lines);
  expect(log).toContain('/api/auth/reset');
  for (const secret of [token, tokenIn(mail.letters().at(-1)!), body.email, mailKey]) expect(log).not.toContain(secret);
});

it('[043-AC14] a refusal and a silence of the mail service are written as a code only', async () => {
  const error = vi.spyOn(logger, 'error').mockImplementation(() => {});
  const { body } = await signUp(app);

  fakeMail(async () => new Response(`{"message":"${body.email}"}`, { status: 401 }));
  await sendResetLetter(body.email);
  const mail = fakeMail(async () => {
    throw new DOMException('timed out', 'TimeoutError');
  });
  await sendResetLetter(body.email);

  expect(error.mock.calls).toEqual([['The mail service refused a letter: 401'], ['The mail service did not answer: TimeoutError']]);
  expect(mail.send.mock.calls[0]![1].signal).toBeInstanceOf(AbortSignal);
  expect((await login(app, body.email)).status).toBe(200);
});

it('[043-AC14] a database that fails after the answer does not stop the server', async () => {
  const error = vi.spyOn(logger, 'error').mockImplementation(() => {});
  fakeMail();
  const email = stranger();
  vi.spyOn(prisma.account, 'findUnique').mockRejectedValueOnce(new Error(`no ${email}`));

  expect((await askLetter(app, email)).status).toBe(204);

  await vi.waitFor(() => expect(error).toHaveBeenCalled());
  expect(error.mock.calls).toEqual([['A reset letter was not sent: Error']]);
});

it('[043-AC2] what is not an email is refused', async () => {
  fakeMail();
  for (const email of ['', 'anna', 5, undefined]) expect((await askLetter(app, email)).status).toBe(400);
});
