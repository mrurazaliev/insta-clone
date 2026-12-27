import type { Express } from 'express';
import request from 'supertest';
import { expect, vi } from 'vitest';
import { uniqueAddress } from './helpers.js';

export type Letter = { sender: { name: string; email: string }; to: { email: string }[]; subject: string; textContent: string };

export const mailKey = 'the-key-of-the-mail';
export const siteUrl = 'https://insta.example';

export function mailSettings() {
  vi.stubEnv('BREVO_API_KEY', mailKey);
  vi.stubEnv('MAIL_FROM', 'letters@example.com');
  vi.stubEnv('SITE_URL', siteUrl);
}

// Stands in place of the mail service: nothing leaves this computer.
export function fakeMail(answer: () => Promise<Response> = async () => new Response('{}', { status: 201 })) {
  const send = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(answer);
  vi.stubGlobal('fetch', send);
  const letters = () => send.mock.calls.map(([, init]) => JSON.parse(String(init.body)) as Letter);
  const lettersTo = (email: string) => letters().filter(({ to }) => to[0]!.email === email);
  return { send, letters, lettersTo };
}

export const askLetter = (app: Express, email: unknown, address = uniqueAddress()) =>
  request(app).post('/api/auth/reset').set('X-Forwarded-For', address).send({ email });

export const tokenIn = (letter: Letter) => /#([\w-]{43})$/m.exec(letter.textContent)![1]!;

// asks for a letter and returns the secret of its link
export async function tokenFor(app: Express, email: string, mail: ReturnType<typeof fakeMail>) {
  const before = mail.lettersTo(email).length;
  expect((await askLetter(app, email)).status).toBe(204);
  await vi.waitFor(() => expect(mail.lettersTo(email)).toHaveLength(before + 1));
  return tokenIn(mail.lettersTo(email).at(-1)!);
}
