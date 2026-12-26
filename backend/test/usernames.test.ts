import request from 'supertest';
import { beforeAll, expect, it, vi } from 'vitest';
import { signUp, uniqueName } from './helpers.js';
import { startStorage } from './storage.js';

await startStorage();
const { createApp } = await import('../src/app.js');

// every account signs up from its own address
vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();

// nobody else has names that begin like this
const start = uniqueName();
const names = Array.from({ length: 10 }, (_, i) => `${start}${i}`);
let cookie: string;

beforeAll(async () => {
  const people = await Promise.all(names.map((username) => signUp(app, { username })));
  cookie = people[0]!.cookie;
});

const find = async (query: string) => (await request(app).get(`/api/usernames?${query}`).set('Cookie', cookie)).body;

it('[010-AC17] at most 8 names that begin like this, without the person who asks', async () => {
  expect(await find(`start=${start}`)).toEqual({ usernames: names.slice(1, 9) });
  expect(await find(`start=${start.slice(0, -1)}`)).toEqual({ usernames: names.slice(1, 9) });
  expect(await find(`start=${start}9`)).toEqual({ usernames: [names[9]] });
  // the middle of a name is not its beginning
  expect(await find(`start=${start.slice(1)}`)).toEqual({ usernames: [] });
});

it('[010-AC17] names that are already on the frame are left out', async () => {
  expect(await find(`start=${start}&without=${names[1]},${names[2]}`)).toEqual({ usernames: names.slice(3) });
});

it('capitals and spaces around do not matter', async () => {
  expect(await find(`start=%20${start.toUpperCase()}9%20`)).toEqual({ usernames: [names[9]] });
});

it('an underscore and a percent are only themselves', async () => {
  await signUp(app, { username: `${start}_x` });

  expect(await find(`start=${start}_`)).toEqual({ usernames: [`${start}_x`] });
  expect(await find(`start=${start}%25`)).toEqual({ usernames: [] });
});

it.each(['%D1%8F', '%00', 'a%20b', '', 'a'.repeat(31)])('nobody can have a name that begins like "%s"', async (wrong) => {
  expect(await find(`start=${wrong}`)).toEqual({ usernames: [] });
});

it('a request without the beginning is refused', async () => {
  expect((await find('')).code).toBe('bad_request');
});

it('[010-AC101] an answer has only names', async () => {
  const answer = JSON.stringify(await find(`start=${start}`));

  expect(answer).not.toContain('@');
  expect(Object.keys(JSON.parse(answer))).toEqual(['usernames']);
});

it('[010-AC99] a guest gets no names', async () => {
  const res = await request(app).get(`/api/usernames?start=${start}`);

  expect([res.status, res.body]).toEqual([401, { code: 'login_required', message: expect.any(String) }]);
});
