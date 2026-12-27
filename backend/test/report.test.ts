import { beforeEach, expect, it, vi } from 'vitest';
import type { Person } from './posts.js';
import { startStorage } from './storage.js';

await startStorage();
const { createApp } = await import('../src/app.js');
const { prisma } = await import('../src/prisma.js');
const { newPerson, savedPost } = await import('./posts.js');

// every account signs up from its own address
vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();

let anna: Person;
let boris: Person;
let id: string;

beforeEach(async () => {
  [anna, boris] = await Promise.all([newPerson(app), newPerson(app)]);
  ({ id } = await savedPost(anna.id));
});

const report = (person: Person, postId: string, body: object = { reason: 'spam' }) => person.put(`/api/posts/${postId}/report`).send(body);
const saved = () => prisma.postReport.findMany({ where: { postId: id }, select: { accountId: true, reason: true, createdAt: true } });

it('[038-AC9] a report keeps who, about what, why and when', async () => {
  const res = await report(boris, id, { reason: 'violence' });

  expect([res.status, res.text]).toEqual([204, '']);
  expect(await saved()).toEqual([{ accountId: boris.id, reason: 'violence', createdAt: expect.any(Date) }]);
});

it('[038-AC9] sent again it is still one, with the first reason', async () => {
  await report(boris, id, { reason: 'spam' });
  const again = await Promise.all([report(boris, id, { reason: 'other' }), report(boris, id, { reason: 'other' })]);

  expect(again.map(({ status }) => status)).toEqual([204, 204]);
  expect(await saved()).toMatchObject([{ reason: 'spam' }]);
});

it('[038-AC10] my own post cannot be reported', async () => {
  expect((await report(anna, id)).status).toBe(403);
  expect(await saved()).toEqual([]);
});

it('[038-AC10] a deleted post, a post of a closed account and an unknown one are not found', async () => {
  const deleted = await savedPost(anna.id, { deletedAt: new Date() });
  const closed = await newPerson(app);
  await prisma.account.update({ where: { id: closed.id }, data: { isPrivate: true } });
  const hidden = await savedPost(closed.id);

  for (const postId of [deleted.id, hidden.id, 'nothing']) expect((await report(boris, postId)).status).toBe(404);
  expect(await prisma.postReport.count({ where: { accountId: boris.id } })).toBe(0);
});

it.each([{}, { reason: 'boring' }, { reason: '' }, { reason: ['spam'] }])('[038-AC10] %j is not a reason', async (body) => {
  expect((await report(boris, id, body)).status).toBe(400);
  expect(await saved()).toEqual([]);
});

it('[038-AC9] the author does not learn about it', async () => {
  await report(boris, id);

  const { body } = await anna.get('/api/notifications');
  expect(JSON.stringify(body)).not.toContain(boris.username);
  expect(JSON.stringify((await anna.get(`/api/posts/${id}`)).body)).not.toContain('report');
});
