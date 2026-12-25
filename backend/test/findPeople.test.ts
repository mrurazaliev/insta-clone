import request from 'supertest';
import { beforeAll, expect, it, vi } from 'vitest';
import { uniqueName } from './helpers.js';
import type { Person } from './posts.js';
import { startStorage } from './storage.js';

await startStorage();
const { createApp } = await import('../src/app.js');
const { prisma } = await import('../src/prisma.js');
const { newPerson } = await import('./posts.js');

vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();

// nobody else has such a word in the name
const word = uniqueName();
let me: Person;
let anna: Person;
let boris: Person;

const change = (person: Person, data: object) => prisma.account.update({ where: { id: person.id }, data });
const search = (text: string) => me.get(`/api/chats/people?text=${encodeURIComponent(text)}`);
const found = async (text: string) => (await search(text)).body.people.map(({ username }: { username: string }) => username);

beforeAll(async () => {
  [me, anna, boris] = await Promise.all([newPerson(app), newPerson(app), newPerson(app)]);
  await change(me, { name: `Me ${word}` });
  await change(anna, { name: `Анна ${word} 100%`, avatarKey: `avatars/${word}` });
  await change(boris, { name: `Boris_${word}` });
});

it('[009-AC68] by the beginning of the username, not by its middle', async () => {
  expect(await found(anna.username.slice(0, -1))).toContain(anna.username);
  expect(await found(` ${anna.username.toUpperCase()} `)).toEqual([anna.username]);
  expect(await found(anna.username.slice(1))).toEqual([]);
});

it('[009-AC68] by any part of the name, in any case, and never oneself', async () => {
  expect((await found(word.toUpperCase())).sort()).toEqual([anna.username, boris.username].sort());
  expect(await found(`аННа ${word}`)).toEqual([anna.username]);
  expect(await found(me.username)).toEqual([]);
});

it('[009-AC68] whose username it is comes before those who have it in the name', async () => {
  const other = await newPerson(app);
  await change(other, { name: boris.username });
  expect(await found(boris.username)).toEqual([boris.username, other.username]);
});

it('[009-AC68] at most 20 people', async () => {
  const start = uniqueName();
  await prisma.account.createMany({
    data: Array.from({ length: 25 }, (_, i) => ({
      username: `${start}${i}`,
      email: `${start}${i}@example.com`,
      name: start,
      passwordHash: 'x',
      locale: 'en' as const,
      theme: 'device' as const,
    })),
  });
  const people = await found(start);
  expect(people).toHaveLength(20);
  expect(new Set(people).size).toBe(20);
});

it('[009-AC68] «%», «_» and «\\» are only themselves', async () => {
  expect(await found(`${word} 100%`)).toEqual([anna.username]);
  expect(await found(`Boris_${word}`)).toEqual([boris.username]);
  expect(await found(`Анна_${word}`)).toEqual([]);
  expect(await found(`${word}\\`)).toEqual([]);
});

it.each(['', '  ', '\0', 'a'.repeat(65)])('[009-AC70] nobody is found by %j', async (text) => {
  expect((await search(text)).body).toEqual({ people: [] });
});

it('[009-AC45] an answer has the username, the name and a link to the photo, and nothing else', async () => {
  const { people } = (await search(word)).body;
  const [first, second] = [anna, boris].map(({ username }) => people.find((person: { username: string }) => person.username === username));

  expect(first).toEqual({ username: anna.username, name: `Анна ${word} 100%`, avatar: expect.stringMatching(/^http.*[?&]X-Amz-Expires=/) });
  expect(second).toEqual({ username: boris.username, name: `Boris_${word}`, avatar: null });
});

it('[009-AC44] a guest finds nobody, and a request without a text is refused', async () => {
  expect((await request(app).get('/api/chats/people?text=a')).status).toBe(401);
  expect((await me.get('/api/chats/people')).status).toBe(400);
});
