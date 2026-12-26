import { beforeEach, expect, it, vi } from 'vitest';
import { startStorage } from './storage.js';

await startStorage();
const { createApp } = await import('../src/app.js');
const { prisma } = await import('../src/prisma.js');
const { newPerson, savedPost } = await import('./posts.js');

// every account signs up from its own address
vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();

type Person = Awaited<ReturnType<typeof newPerson>>;
let anna: Person;
let boris: Person;
let vera: Person;

beforeEach(async () => {
  [anna, boris, vera] = await Promise.all([newPerson(app), newPerson(app), newPerson(app)]);
});

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000);
const number = async (person: Person) => (await person.get('/api/chats/news')).body.notifications as number;
const seen = async (person: Person, to: unknown) => (await person.put('/api/notifications/seen', { to })).status;
const seenTo = async (person: Person) => (await person.get('/api/notifications')).body.seenTo as string | null;
const liked = (person: Person, postId: string, createdAt: Date) => prisma.postLike.create({ data: { postId, accountId: person.id, createdAt } });

it('[017-AC6] [017-AC7] the number is what came after the last look, for every device', async () => {
  const post = await savedPost(anna.id);
  const [old, late] = [minutesAgo(5), minutesAgo(3)];
  await liked(boris, post.id, old);
  expect([await number(anna), await seenTo(anna)]).toEqual([1, null]);

  expect(await seen(anna, old.toISOString())).toBe(204);
  expect([await number(anna), await seenTo(anna)]).toEqual([0, old.toISOString()]);

  await liked(vera, post.id, late);
  expect(await number(anna)).toBe(1);
  // somebody else's look changes nothing here
  await seen(boris, new Date().toISOString());
  expect(await number(anna)).toBe(1);
});

it('[017-AC7] only forward, and never past now', async () => {
  const [old, late] = [minutesAgo(5), minutesAgo(3)];
  await Promise.all([seen(anna, late.toISOString()), seen(anna, old.toISOString()), seen(anna, late.toISOString())]);
  expect(await seenTo(anna)).toBe(late.toISOString());
  await seen(anna, old.toISOString());
  expect(await seenTo(anna)).toBe(late.toISOString());

  await seen(anna, '2999-01-01T00:00:00.000Z');
  expect(new Date((await seenTo(anna))!).getTime()).toBeLessThanOrEqual(Date.now());
  for (const bad of [undefined, 5, 'yesterday']) expect(await seen(anna, bad)).toBe(400);
});

it('[017-AC6] the count stops at 100', async () => {
  const post = await savedPost(anna.id);
  await prisma.postComment.createMany({
    data: Array.from({ length: 105 }, () => ({ postId: post.id, authorId: boris.id, requestId: crypto.randomUUID(), text: 'Hi' })),
  });
  expect(await number(anna)).toBe(100);
});
