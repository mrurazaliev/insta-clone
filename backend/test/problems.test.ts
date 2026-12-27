import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { beforeEach, expect, it, vi } from 'vitest';
import { startStorage } from './storage.js';

await startStorage();
const { createApp } = await import('../src/app.js');
const { prisma } = await import('../src/prisma.js');
const { newPerson } = await import('./posts.js');

vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();

type Person = Awaited<ReturnType<typeof newPerson>>;
let anna: Person;

beforeEach(async () => {
  await prisma.problemReport.deleteMany();
  anna = await newPerson(app);
});

const send = (person: Person, text: unknown, requestId = randomUUID()) => person.post('/api/problems', { requestId, text });

it('[040-AC10] a problem is saved once with the account and the time', async () => {
  const requestId = randomUUID();
  expect((await send(anna, '  the feed is empty  ', requestId)).status).toBe(204);
  expect((await send(anna, '  the feed is empty  ', requestId)).status).toBe(204);

  const rows = await prisma.problemReport.findMany({ where: { accountId: anna.id } });
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ accountId: anna.id, requestId, text: 'the feed is empty' });
  expect(rows[0]!.createdAt).toBeInstanceOf(Date);
});

it('[040-AC11] empty text, text longer than 1000 and the eleventh in an hour are refused', async () => {
  expect((await send(anna, '   ')).status).toBe(400);
  expect((await send(anna, 'x'.repeat(1001))).status).toBe(400);
  expect((await send(anna, 'x'.repeat(1000))).status).toBe(204);

  for (let i = 0; i < 9; i++) expect((await send(anna, `n${i}`)).status).toBe(204);
  const refused = await send(anna, 'too many');
  expect([refused.status, refused.body.code]).toEqual([429, 'too_many_requests']);
  expect(await prisma.problemReport.count({ where: { accountId: anna.id } })).toBe(10);
});

it('[040-AC12] nobody can read the saved messages, and a guest cannot send one', async () => {
  expect((await send(anna, 'broken')).status).toBe(204);

  expect((await anna.get('/api/problems')).status).toBe(404);
  expect((await request(app).post('/api/problems').send({ requestId: randomUUID(), text: 'guest' })).status).toBe(401);
  expect(await prisma.problemReport.count({ where: { accountId: anna.id } })).toBe(1);
});
