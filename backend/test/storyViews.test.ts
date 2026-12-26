import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { uniqueAddress } from './helpers.js';
import { startStorage } from './storage.js';

await startStorage();
const { createApp } = await import('../src/app.js');
const { prisma } = await import('../src/prisma.js');
const { newPerson } = await import('./posts.js');
const { deleteStories, follow, hoursAgo, savedStory, watch } = await import('./stories.js');

// every account signs up from its own address
vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();

type Person = Awaited<ReturnType<typeof newPerson>>;
let anna: Person;
let boris: Person;

beforeEach(async () => {
  await deleteStories();
  [anna, boris] = await Promise.all([newPerson(app), newPerson(app)]);
});

const view = (person: Person, id: string) => person.put(`/api/stories/${id}/view`);
const like = (person: Person, id: string) => person.put(`/api/stories/${id}/like`);
const unlike = (person: Person, id: string) => person.delete(`/api/stories/${id}/like`);
const viewers = (person: Person, id: string, after = '') => person.get(`/api/stories/${id}/viewers${after && `?after=${after}`}`);
const rowsOf = (storyId: string) => prisma.storyView.findMany({ where: { storyId } });

const changes = { view, like, unlike };
const each = Object.keys(changes) as (keyof typeof changes)[];

describe('a view', () => {
  it('[010-AC65] is counted once for a person, and the author sees it', async () => {
    const { id } = await savedStory(anna.id);

    const res = await view(boris, id);

    expect([res.status, res.text]).toEqual([204, '']);
    expect(await rowsOf(id)).toEqual([{ storyId: id, viewerId: boris.id, createdAt: expect.any(Date), likedAt: null }]);
    expect((await anna.get(`/api/stories?author=${anna.username}`)).body.stories[0].views).toBe(1);
  });

  it('[010-AC65] of the author is not one', async () => {
    const { id } = await savedStory(anna.id);

    const res = await view(anna, id);

    expect([res.status, res.body.code]).toEqual([403, 'forbidden']);
    expect(await rowsOf(id)).toEqual([]);
  });

  it('[010-AC66] is not added again, in a row or at once', async () => {
    const { id } = await savedStory(anna.id);
    for (let i = 0; i < 3; i++) await view(boris, id);
    const before = await rowsOf(id);
    const second = await savedStory(anna.id);

    const answers = await Promise.all(Array.from({ length: 10 }, () => view(boris, second.id)));

    expect(answers.map((res) => res.status)).toEqual(Array(10).fill(204));
    expect([before.length, (await rowsOf(second.id)).length]).toEqual([1, 1]);
  });

  it('[010-AC67] hides the Story from this person only', async () => {
    const vera = await newPerson(app);
    await Promise.all([boris, vera].map((person) => follow(person.id, [anna])));
    const { id } = await savedStory(anna.id);

    await view(boris, id);

    expect((await boris.get('/api/tray')).body.authors).toEqual([]);
    expect((await boris.get(`/api/stories?author=${anna.username}`)).status).toBe(404);
    expect((await boris.get(`/api/stories/${id}/links`)).status).toBe(404);
    expect((await vera.get('/api/tray')).body.authors).toEqual([{ username: anna.username, avatar: null }]);
    expect((await anna.get('/api/tray')).body.own).toBe(true);
  });
});

describe('a like', () => {
  it('is set and taken back, also when the Story was seen before', async () => {
    const { id } = await savedStory(anna.id);
    await view(boris, id);
    const [seen] = await rowsOf(id);

    expect((await like(boris, id)).status).toBe(204);
    expect(await rowsOf(id)).toEqual([{ ...seen, likedAt: expect.any(Date) }]);

    expect((await unlike(boris, id)).status).toBe(204);
    expect(await rowsOf(id)).toEqual([seen]);
  });

  it('[010-AC74] is one, in a row or at once', async () => {
    const { id } = await savedStory(anna.id);

    const answers = await Promise.all(Array.from({ length: 10 }, () => like(boris, id)));
    const [first] = await rowsOf(id);
    await like(boris, id);

    expect(answers.map((res) => res.status)).toEqual(Array(10).fill(204));
    expect(await rowsOf(id)).toEqual([first]);
    expect((await viewers(anna, id)).body.likes).toBe(1);
  });

  it('[010-AC76] of the author is refused', async () => {
    const { id } = await savedStory(anna.id);

    for (const res of [await like(anna, id), await unlike(anna, id)]) expect([res.status, res.body.code]).toEqual([403, 'forbidden']);
    expect(await rowsOf(id)).toEqual([]);
  });

  it('[010-AC77] without a view adds the view', async () => {
    const { id } = await savedStory(anna.id);

    await like(boris, id);

    expect((await viewers(anna, id)).body).toEqual({ views: 1, likes: 1, viewers: [{ username: boris.username, avatar: null, liked: true }], next: null });
  });
});

describe('the list of viewers', () => {
  it('[010-AC69] [010-AC101] has only names and hearts, from the last to the first, and both numbers', async () => {
    const vera = await newPerson(app);
    const { id } = await savedStory(anna.id);
    await watch(id, vera.id, { createdAt: hoursAgo(2), likedAt: new Date() });
    await watch(id, boris.id, { createdAt: hoursAgo(1) });

    const res = await viewers(anna, id);

    expect([res.status, res.body]).toEqual([
      200,
      { views: 2, likes: 1, viewers: [{ username: boris.username, avatar: null, liked: false }, { username: vera.username, avatar: null, liked: true }], next: null },
    ]);
  });

  it('[010-AC69] [010-AC101] [010-AC102] comes in parts of 20 without repeats and gaps, however many are asked for', async () => {
    const people = await Promise.all(Array.from({ length: 25 }, () => newPerson(app)));
    const { id } = await savedStory(anna.id);
    const createdAt = hoursAgo(1);
    for (const person of people) await watch(id, person.id, { createdAt, likedAt: createdAt });

    const first = (await anna.get(`/api/stories/${id}/viewers?limit=100&take=100`)).body;
    await view(boris, id);
    const second = (await viewers(anna, id, first.next)).body;

    expect([first.viewers.length, second.viewers.length, second.next]).toEqual([20, 5, null]);
    // about a viewer the server gives only the name (010-AC101), also in the place of the next part
    expect(first.next).toBe(first.viewers[19].username);
    const shown = [...first.viewers, ...second.viewers].map(({ username }) => username);
    expect(shown.sort()).toEqual(people.map(({ username }) => username).sort());
    // the numbers are about everybody, not about this part
    expect([first.views, first.likes, second.views, second.likes]).toEqual([25, 25, 26, 25]);
  });

  it('of a Story nobody has seen is empty', async () => {
    const { id } = await savedStory(anna.id);

    expect((await viewers(anna, id)).body).toEqual({ views: 0, likes: 0, viewers: [], next: null });
  });

  it('[010-AC71] is forbidden for others, and «not found» when they cannot see the Story', async () => {
    const { id } = await savedStory(anna.id);
    const ended = await savedStory(anna.id, { createdAt: hoursAgo(24) });
    await watch(id, boris.id);

    const res = await viewers(boris, id);

    expect([res.status, res.body]).toEqual([403, { code: 'forbidden', message: 'Forbidden' }]);
    expect((await viewers(boris, ended.id)).status).toBe(404);
  });

  it('a wrong place in it is refused', async () => {
    const { id } = await savedStory(anna.id);

    expect((await viewers(anna, id, 'anything')).status).toBe(400);
  });
});

it('[010-AC44] another person in the request changes nothing', async () => {
  const vera = await newPerson(app);
  const { id } = await savedStory(anna.id);

  for (const path of ['view', 'like']) await boris.put(`/api/stories/${id}/${path}`, { viewerId: vera.id, username: vera.username });

  expect((await rowsOf(id)).map(({ viewerId }) => viewerId)).toEqual([boris.id]);
});

describe('[010-AC96] a Story that ended, was deleted or never was', () => {
  it.each(each)('%s: not found, nothing is saved', async (change) => {
    const ended = await savedStory(anna.id, { createdAt: hoursAgo(24) });
    const deleted = await savedStory(anna.id, { deletedAt: new Date(), color: null });

    for (const id of [ended.id, deleted.id, randomUUID(), 'anything', '%00']) {
      for (const person of [anna, boris]) {
        const res = await changes[change](person, id);
        expect([res.status, res.body.code]).toEqual([404, 'not_found']);
      }
    }
    expect(await prisma.storyView.count()).toBe(0);
  });

  it('[010-AC71] [016-AC34] the author still sees viewers of an ended Story; another person does not', async () => {
    const ended = await savedStory(anna.id, { createdAt: hoursAgo(24) });
    await watch(ended.id, boris.id);

    const own = await viewers(anna, ended.id);
    expect(own.status).toBe(200);
    expect(own.body.views).toBe(1);
    expect((await viewers(boris, ended.id)).status).toBe(404);
  });

  it('[010-AC71] viewers of a deleted Story are not shown, to its author too', async () => {
    const deleted = await savedStory(anna.id, { deletedAt: new Date(), color: null });
    await watch(deleted.id, boris.id);

    for (const id of [deleted.id, randomUUID()]) {
      for (const person of [anna, boris]) {
        const res = await viewers(person, id);
        expect([res.status, res.body.code]).toEqual([404, 'not_found']);
      }
    }
  });
});

describe('[010-AC89] too many likes a minute', () => {
  // likes set and taken back
  async function send(person: Person, id: string, count: number, address: () => string) {
    const statuses = [];
    for (let i = 0; i < count; i++) statuses.push((await (i % 2 ? unlike : like)(person, id).set('X-Forwarded-For', address())).status);
    return statuses;
  }

  it('the 61st of an account is refused, whatever the address; views are not', async () => {
    const { id } = await savedStory(anna.id);
    expect(new Set(await send(boris, id, 60, uniqueAddress))).toEqual(new Set([204]));

    const res = await like(boris, id).set('X-Forwarded-For', uniqueAddress());

    expect([res.status, res.body]).toEqual([429, { code: 'too_many_requests', message: 'Too many requests' }]);
    expect((await rowsOf(id))[0]!.likedAt).toBeNull();
    expect((await view(boris, id)).status).toBe(204);
  });

  it('the 181st of an address is refused, whatever the account', async () => {
    const { id } = await savedStory(anna.id);
    const people = await Promise.all(Array.from({ length: 4 }, () => newPerson(app)));
    const address = uniqueAddress();
    const statuses = await Promise.all(people.slice(1).map((person) => send(person, id, 60, () => address)));
    expect(new Set(statuses.flat())).toEqual(new Set([204]));

    const res = await like(people[0]!, id).set('X-Forwarded-For', address);

    expect(res.status).toBe(429);
    expect((await like(people[0]!, id).set('X-Forwarded-For', uniqueAddress())).status).toBe(204);
  });
});

it('[010-AC99] a guest can do none of it', async () => {
  const { id } = await savedStory(anna.id);

  const answers = [
    await request(app).put(`/api/stories/${id}/view`),
    await request(app).put(`/api/stories/${id}/like`),
    await request(app).delete(`/api/stories/${id}/like`),
    await request(app).get(`/api/stories/${id}/viewers`),
  ];

  expect(answers.map((res) => [res.status, res.body.code])).toEqual(Array(4).fill([401, 'login_required']));
  expect(await rowsOf(id)).toEqual([]);
});
