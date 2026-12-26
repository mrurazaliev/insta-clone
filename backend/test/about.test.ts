import { beforeEach, expect, it, vi } from 'vitest';
import type { Person } from './posts.js';
import { startStorage } from './storage.js';

await startStorage();
const { createApp } = await import('../src/app.js');
const { prisma } = await import('../src/prisma.js');
const { newPerson } = await import('./posts.js');

// every account signs up from its own address
vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();

let anna: Person;
let boris: Person;

beforeEach(async () => {
  [anna, boris] = await Promise.all([newPerson(app), newPerson(app)]);
  await prisma.account.update({ where: { id: anna.id }, data: { createdAt: new Date('2026-11-30T23:59:59Z') } });
});

const about = (person: Person, username: string) => person.get(`/api/profiles/${username}/about`);

it('[038-AC11] it says the username, the avatar and the month, and nothing else', async () => {
  const { status, body } = await about(boris, anna.username);

  expect([status, body]).toEqual([200, { username: anna.username, avatar: null, joined: '2026-11' }]);
});

it('[038-AC11] a closed account tells it to its followers only', async () => {
  await prisma.account.update({ where: { id: anna.id }, data: { isPrivate: true } });
  const closed = await about(boris, anna.username);
  expect(closed.status).toBeGreaterThanOrEqual(400);
  expect(JSON.stringify(closed.body)).not.toContain('2026');

  await prisma.follow.create({ data: { followerId: boris.id, followedId: anna.id } });
  expect((await about(boris, anna.username)).body.joined).toBe('2026-11');
});

it('[038-AC11] an unknown account is not found', async () => {
  expect((await about(boris, 'nobody.at.all')).status).toBe(404);
});
