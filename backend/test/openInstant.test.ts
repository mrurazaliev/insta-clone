import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Person } from './posts.js';
import { startStorage } from './storage.js';

const storage = await startStorage();
const { createApp } = await import('../src/app.js');
const { prisma } = await import('../src/prisma.js');
const { newPerson } = await import('./posts.js');
const { hoursAgo } = await import('./stories.js');
const { open, savedInstant, waiting } = await import('./instants.js');
const { cleanInstants } = await import('../src/services/instant.service.js');

// every account signs up from its own address
vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();

let anna: Person;
let boris: Person;
let vera: Person;

beforeEach(async () => {
  await prisma.instant.deleteMany();
  storage.files.clear();
  [anna, boris, vera] = await Promise.all([newPerson(app), newPerson(app), newPerson(app)]);
});

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000);

it('[015-AC9] authors stand with what was not opened, the newest author first, the oldest Instant first', async () => {
  const first = await savedInstant(anna, [boris], minutesAgo(9));
  const ofVera = await savedInstant(vera, [boris, anna], minutesAgo(5));
  const second = await savedInstant(anna, [boris], minutesAgo(1));
  await savedInstant(anna, undefined);

  expect(await waiting(boris)).toEqual([
    { username: anna.username, avatar: null, instants: [first.id, second.id] },
    { username: vera.username, avatar: null, instants: [ofVera.id] },
  ]);
  expect(await waiting(vera)).toEqual([]);
});

describe('[015-AC11] opened once, it is gone', () => {
  it('for this person only', async () => {
    const instant = await savedInstant(anna, [boris, vera]);

    const res = await open(boris, instant.id);

    expect([res.status, res.body]).toEqual([200, { link: expect.stringContaining(instant.fileKey), createdAt: instant.sentAt!.toISOString() }]);
    expect(new URL(res.body.link).searchParams.get('X-Amz-Expires')).toBe('900');
    expect(await waiting(boris)).toEqual([]);
    const again = await open(boris, instant.id);
    expect([again.status, again.body.code]).toEqual([404, 'not_found']);
    expect((await open(vera, instant.id)).status).toBe(200);
  });

  it('the same showing can be asked for again for a minute', async () => {
    const { id } = await savedInstant(anna, [boris]);
    const requestId = randomUUID();
    await open(boris, id, requestId);

    expect((await open(boris, id, requestId)).status).toBe(200);

    await prisma.instantRecipient.updateMany({ where: { instantId: id }, data: { openedAt: minutesAgo(2) } });
    expect((await open(boris, id, requestId)).status).toBe(404);
  });
});

it('[015-AC12] many at once, one wins', async () => {
  const { id } = await savedInstant(anna, [boris]);

  const answers = await Promise.all(Array.from({ length: 10 }, () => open(boris, id)));

  expect(answers.map(({ status }) => status).sort()).toEqual([200, ...Array(9).fill(404)]);
});

describe('[015-AC13] after 24 hours', () => {
  it('it is not shown', async () => {
    const old = await savedInstant(anna, [boris], hoursAgo(24.01));
    const fresh = await savedInstant(anna, [boris], hoursAgo(23.9));

    expect((await waiting(boris))[0]!.instants).toEqual([fresh.id]);
    expect((await open(boris, old.id)).status).toBe(404);
  });

  it('the file is deleted when no link works any more, and so is what was not sent for 6 hours', async () => {
    const all = {
      old: await savedInstant(anna, [boris], hoursAgo(24.3)),
      linked: await savedInstant(anna, [boris], hoursAgo(24.1)),
      fresh: await savedInstant(anna, [boris]),
      forgotten: await savedInstant(anna, undefined, undefined, hoursAgo(7)),
      chosen: await savedInstant(anna, undefined, undefined, hoursAgo(5)),
    };
    for (const { fileKey } of Object.values(all)) storage.files.set(fileKey, { body: Buffer.from('a'), type: 'image/jpeg', cacheControl: '' });

    await cleanInstants();

    const left = await prisma.instant.findMany({ select: { id: true } });
    const kept = [all.linked, all.fresh, all.chosen];
    expect(left.map(({ id }) => id).sort()).toEqual(kept.map(({ id }) => id).sort());
    expect([...storage.files.keys()].sort()).toEqual(kept.map(({ fileKey }) => fileKey).sort());
  });

  it('when the storage fails, the row stays for the next time', async () => {
    const { id } = await savedInstant(anna, [boris], hoursAgo(25));
    storage.refuses = true;
    await expect(cleanInstants()).rejects.toThrow();
    storage.refuses = false;
    expect(await prisma.instant.count({ where: { id } })).toBe(1);
  });
});

it('[015-AC14] not mine, not sent or none is not found, a guest is refused, no ids of accounts', async () => {
  const mine = await savedInstant(anna, [boris]);
  const notSent = await savedInstant(anna, undefined);

  for (const id of [mine.id, notSent.id, randomUUID(), 'anything', '%00']) {
    for (const person of [vera, anna]) {
      const res = await open(person, id);
      expect([res.status, res.body.code]).toEqual([404, 'not_found']);
    }
  }
  expect((await boris.post(`/api/instants/${mine.id}/open`, {})).status).toBe(400);
  for (const res of [await request(app).get('/api/instants'), await request(app).post(`/api/instants/${mine.id}/open`)]) {
    expect([res.status, res.body.code]).toEqual([401, 'login_required']);
  }
  const { text } = await boris.get('/api/instants');
  for (const { id } of [anna, boris]) expect(text).not.toContain(id);
  // the link comes only with the opening
  expect(text).not.toContain(mine.fileKey);
});
