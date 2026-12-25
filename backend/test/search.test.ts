import { randomBytes } from 'node:crypto';
import request from 'supertest';
import { beforeAll, expect, it, vi } from 'vitest';
import { startStorage } from './storage.js';

await startStorage();
const { createApp } = await import('../src/app.js');
const { prisma } = await import('../src/prisma.js');
const { newPerson } = await import('./posts.js');

// every account signs up from its own address
vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();

let anna: Awaited<ReturnType<typeof newPerson>>;

beforeAll(async () => {
  anna = await newPerson(app);
});

// letters that nobody else has in a name
const rare = () => 'q' + randomBytes(5).toString('hex');
const add = (username: string, changes: { name?: string; bio?: string; avatarKey?: string } = {}) =>
  prisma.account.create({ data: { username, email: `${username}@example.com`, passwordHash: 'none', locale: 'en', theme: 'device', ...changes } });

const search = async (text: string) => (await anna.get(`/api/search?text=${encodeURIComponent(text)}`)).body;
const found = async (text: string) => (await search(text)).people.map((person: { username: string }) => person.username);

it('[007-AC1] any part of the username or of the name finds a person, capitals do not matter', async () => {
  const part = rare();
  await add(`a.${part}_z`);
  await add(`b${rare()}`, { name: `Мария ${part.toUpperCase()} Ёлкина` });

  expect(await found(part)).toHaveLength(2);
  expect(await found(` @${part.toUpperCase()} `)).toHaveLength(2);
  expect(await found(`мария ${part} ёл`)).toHaveLength(1);
});

it('[007-AC1] I am found like anybody else', async () => {
  expect(await found(anna.username)).toEqual([anna.username]);
});

it('[007-AC2] usernames that begin like this are first, the exact one before them', async () => {
  const part = rare();
  await add(`a${part}`);
  await add(`b${rare()}`, { name: part });
  await add(`${part}b`);
  await add(`${part}a`);
  await add(part);

  const people = await found(part);

  expect(people.slice(0, 4)).toEqual([part, `${part}a`, `${part}b`, `a${part}`]);
  expect(people).toHaveLength(5);
});

it('[007-AC2] at most 30 people, and whether there are more', async () => {
  const part = rare();
  for (let i = 0; i < 20; i++) await add(`${part}${i}`);
  for (let i = 0; i < 10; i++) await add(`a${i}${part}`);
  const all = await search(part);
  expect([all.people.length, all.more]).toEqual([30, false]);

  await add(`b${part}`);
  const cut = await search(part);
  expect([cut.people.length, cut.more]).toEqual([30, true]);
  expect(new Set(cut.people.map((person: { username: string }) => person.username)).size).toBe(30);
});

it('[007-AC3] special characters are only themselves', async () => {
  const part = rare();
  await add(`${part}_1`);
  await add(`${part}x1`);
  await add(`b${rare()}`, { name: `${part} 100% \\ 'quoted' "twice"` });

  expect(await found(`${part}_`)).toEqual([`${part}_1`]);
  for (const text of ['100%', '100% \\', "100% \\ 'quoted' \"twice\""]) expect(await found(`${part} ${text}`), text).toHaveLength(1);
  for (const text of [`${part}%1`, `${part}\\`, `${part}' OR '1'='1`]) expect(await found(text), text).toEqual([]);
});

it.each(['', '   ', '@', 'a'.repeat(65), 'a\0'])('a search for %j is refused', async (text) => {
  const res = await anna.get(`/api/search?text=${encodeURIComponent(text)}`);

  expect([res.status, res.body.code]).toEqual([400, 'bad_request']);
});

it('64 characters are still searched for, and nobody has them', async () => {
  expect(await search('я'.repeat(64))).toEqual({ people: [], more: false });
});

it('[007-AC13] a guest finds nobody', async () => {
  const res = await request(app).get(`/api/search?text=${anna.username}`);

  expect([res.status, res.body]).toEqual([401, { code: 'login_required', message: expect.any(String) }]);
});

it('[007-AC14] an answer has nothing private, and the email and the bio are not searched', async () => {
  const [username, bio] = [rare(), rare()];
  await add(username, { name: 'Vera', bio, avatarKey: 'the-key' });

  const answer = await search(username);

  expect(answer).toEqual({ people: [{ username, name: 'Vera', avatar: expect.stringMatching(/^http.*the-key.*Signature/) }], more: false });
  expect(await found(bio)).toEqual([]);
  expect(await found(`${username}@example.com`)).toEqual([]);
});
