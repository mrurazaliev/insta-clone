import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { uniqueAddress } from './helpers.js';
import { startStorage } from './storage.js';

await startStorage();
const { createApp } = await import('../src/app.js');
const { prisma } = await import('../src/prisma.js');
const { newPerson } = await import('./posts.js');
const { deleteStories, hoursAgo, savedStory, watch } = await import('./stories.js');

// every account signs up from its own address
vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();

type Person = Awaited<ReturnType<typeof newPerson>>;
let anna: Person;
let boris: Person;
let vera: Person;

beforeEach(async () => {
  await deleteStories();
  [anna, boris, vera] = await Promise.all([newPerson(app), newPerson(app), newPerson(app)]);
});

const write = (person: Person, storyId: string, text: unknown, changes: object = {}) =>
  person.post(`/api/stories/${storyId}/comments`, { requestId: randomUUID(), text, ...changes });
const read = (person: Person, storyId: string, query = '') => person.get(`/api/stories/${storyId}/comments${query}`);
const remove = (person: Person, storyId: string, id: string) => person.delete(`/api/stories/${storyId}/comments/${id}`);
const rowsOf = (storyId: string) => prisma.storyComment.findMany({ where: { storyId } });

// a comment as it lies in the database
const savedComment = (storyId: string, authorId: string, createdAt = new Date()) =>
  prisma.storyComment.create({ data: { storyId, authorId, requestId: randomUUID(), text: 'a comment', createdAt } });

describe('a comment is written', () => {
  it('[010-AC80] [010-AC101] saved with its author and time, and has only the name', async () => {
    const { id } = await savedStory(anna.id);

    const res = await write(boris, id, 'Hello');

    expect([res.status, res.body]).toEqual([
      201,
      { id: expect.any(String), author: boris.username, authorAvatar: null, text: 'Hello', createdAt: expect.any(String), mayDelete: true },
    ]);
    expect(await rowsOf(id)).toEqual([expect.objectContaining({ id: res.body.id, authorId: boris.id, text: 'Hello' })]);
    expect((await read(vera, id)).body).toEqual({ count: 1, comments: [{ ...res.body, mayDelete: false }], next: null });
  });

  it('also by the author of the Story and by whoever has already seen it', async () => {
    const { id } = await savedStory(anna.id);
    await watch(id, boris.id);

    expect([(await write(anna, id, 'one')).status, (await write(boris, id, 'two')).status]).toEqual([201, 201]);
    expect((await read(boris, id)).body.count).toBe(2);
  });

  it('the edges are trimmed, the lines inside stay, HTML is only a text', async () => {
    const { id } = await savedStory(anna.id);

    const res = await write(boris, id, ' \r\n<b>one</b>\r\n\r\n two\n ');

    expect(res.body.text).toBe('<b>one</b>\n\n two');
  });

  it.each([
    ['empty', ''],
    ['only spaces', ' \n\t '],
    ['2201 characters', 'я'.repeat(2201)],
    ['a character the database cannot store', 'a\u0000b'],
    ['no text', undefined],
    ['something else', { not: 'a text' }],
  ])('[010-AC81] %s is refused', async (_name, text) => {
    const { id } = await savedStory(anna.id);

    const res = await write(boris, id, text);

    expect([res.status, res.body.code]).toEqual([400, 'bad_request']);
    expect(await rowsOf(id)).toEqual([]);
  });

  it('[010-AC81] 2200 characters are saved, however many bytes they take', async () => {
    const { id } = await savedStory(anna.id);
    const text = '😀'.repeat(2200);

    const res = await write(boris, id, ` ${text} `);

    expect([res.status, res.body.text]).toEqual([201, text]);
  });

  it('[010-AC44] another author in the request changes nothing', async () => {
    const { id } = await savedStory(anna.id);

    const res = await write(boris, id, 'Hello', { author: vera.username, authorId: vera.id });

    expect([res.status, res.body.author]).toEqual([201, boris.username]);
    expect((await rowsOf(id)).map(({ authorId }) => authorId)).toEqual([boris.id]);
  });
});

describe('[010-AC82] one sending makes one comment', () => {
  it('when it is repeated', async () => {
    const { id } = await savedStory(anna.id);
    const requestId = randomUUID();
    const first = await write(boris, id, 'Hello', { requestId });

    const second = await write(boris, id, 'Hello', { requestId });

    expect([first.status, second.status, second.body]).toEqual([201, 200, first.body]);
    expect(await rowsOf(id)).toHaveLength(1);
  });

  it('when it comes several times at once', async () => {
    const { id } = await savedStory(anna.id);
    const requestId = randomUUID();

    const answers = await Promise.all(Array.from({ length: 5 }, () => write(boris, id, 'Hello', { requestId })));

    expect(answers.map((res) => res.status).sort()).toEqual([200, 200, 200, 200, 201]);
    expect(await rowsOf(id)).toHaveLength(1);
  });

  it('the same number at another Story is refused, of another person it is another sending', async () => {
    const [first, second] = [await savedStory(anna.id), await savedStory(anna.id)];
    const requestId = randomUUID();
    await write(boris, first.id, 'Hello', { requestId });

    const res = await write(boris, second.id, 'Hello', { requestId });

    expect([res.status, res.body.code]).toEqual([400, 'bad_request']);
    expect(await rowsOf(second.id)).toEqual([]);
    expect((await write(vera, first.id, 'Hello', { requestId })).status).toBe(201);
  });
});

describe('comments are read', () => {
  it('[010-AC78] [010-AC102] from new to old in parts of 20, without repeats and gaps, however many are asked for', async () => {
    const { id } = await savedStory(anna.id);
    // five at a time
    const times = [1, 2, 3, 4, 5].map(hoursAgo);
    const saved = [];
    for (let i = 0; i < 25; i++) saved.push(await savedComment(id, boris.id, times[Math.floor(i / 5)]));

    const first = (await read(vera, id, '?limit=100&take=100')).body;
    await write(vera, id, 'new');
    await remove(anna, id, first.comments[19].id);
    const second = (await read(vera, id, `?after=${first.next}`)).body;

    expect([first.comments.length, first.count, second.comments.length, second.count, second.next]).toEqual([20, 25, 5, 25, null]);
    const shown = [...first.comments, ...second.comments] as { id: string; createdAt: string }[];
    expect(shown.map((comment) => comment.id).sort()).toEqual(saved.map((comment) => comment.id).sort());
    expect(shown.map(({ createdAt }) => createdAt)).toEqual(saved.map(({ createdAt }) => createdAt.toISOString()));
  });

  it('[010-AC78] the Story says how many there are', async () => {
    const { id } = await savedStory(anna.id);
    await write(boris, id, 'one');
    await write(anna, id, 'two');

    expect((await vera.get(`/api/stories?author=${anna.username}`)).body.stories[0].comments).toBe(2);
  });

  it('none is an empty list', async () => {
    const { id } = await savedStory(anna.id);

    expect((await read(boris, id)).body).toEqual({ count: 0, comments: [], next: null });
  });

  it('a wrong place is refused', async () => {
    const { id } = await savedStory(anna.id);

    expect((await read(boris, id, '?after=anything')).status).toBe(400);
  });
});

describe('a comment is deleted', () => {
  it.each([
    ['its author', () => boris],
    ['the author of the Story', () => anna],
  ])('[010-AC83] by %s, for everybody', async (_name, who) => {
    const { id } = await savedStory(anna.id);
    const comment = await savedComment(id, boris.id);
    const other = await savedComment(id, vera.id);
    const shown = (await read(who(), id)).body.comments.find((one: { id: string }) => one.id === comment.id);

    const res = await remove(who(), id, comment.id);

    expect([shown.mayDelete, res.status, res.text]).toEqual([true, 204, '']);
    for (const person of [anna, boris, vera]) {
      const { count, comments } = (await read(person, id)).body;
      expect([count, comments.map((one: { id: string }) => one.id)]).toEqual([1, [other.id]]);
    }
  });

  it('[010-AC84] by nobody else', async () => {
    const { id } = await savedStory(anna.id);
    const comment = await savedComment(id, boris.id);

    const res = await remove(vera, id, comment.id);

    expect([res.status, res.body.code]).toEqual([403, 'forbidden']);
    expect((await read(vera, id)).body.comments[0].mayDelete).toBe(false);
    expect(await rowsOf(id)).toHaveLength(1);
  });

  it('[010-AC84] not through another Story, though it is one\'s own', async () => {
    const [annas, veras] = [await savedStory(anna.id), await savedStory(vera.id)];
    const comment = await savedComment(annas.id, boris.id);

    await remove(vera, veras.id, comment.id);

    expect(await rowsOf(annas.id)).toHaveLength(1);
  });

  it('[010-AC85] the second time without an error', async () => {
    const { id } = await savedStory(anna.id);
    const comment = await savedComment(id, boris.id);
    await remove(anna, id, comment.id);

    expect((await remove(boris, id, comment.id)).status).toBe(204);
    expect((await remove(boris, id, 'anything')).status).toBe(204);
  });
});

it('[010-AC84] [010-AC96] [016-AC33] an ended Story: the author still reads comments, another person gets 404, nobody writes or deletes', async () => {
  const ended = await savedStory(anna.id, { createdAt: hoursAgo(24) });
  const comment = await savedComment(ended.id, boris.id);

  const kept = await read(anna, ended.id);
  expect(kept.status).toBe(200);
  expect(kept.body.comments.map(({ id }: { id: string }) => id)).toEqual([comment.id]);
  expect((await read(boris, ended.id)).status).toBe(404);

  for (const person of [anna, boris]) {
    expect([(await write(person, ended.id, 'late')).status, (await remove(person, ended.id, comment.id)).status]).toEqual([404, 404]);
  }
  expect((await prisma.storyComment.findMany()).map(({ id }) => id)).toEqual([comment.id]);
});

it('[010-AC84] [010-AC96] a deleted Story, or none: no comments, no new ones, no deleting, for its author too', async () => {
  const ended = await savedStory(anna.id, { createdAt: hoursAgo(24) });
  const deleted = await savedStory(anna.id, { deletedAt: new Date(), color: null });
  const comment = await savedComment(ended.id, boris.id);

  for (const id of [deleted.id, randomUUID(), 'anything', '%00']) {
    for (const person of [anna, boris]) {
      const answers = [await read(person, id), await write(person, id, 'late'), await remove(person, id, comment.id)];
      expect(answers.map((res) => [res.status, res.body.code])).toEqual(Array(3).fill([404, 'not_found']));
    }
  }
  expect((await prisma.storyComment.findMany()).map(({ id }) => id)).toEqual([comment.id]);
});

describe('[010-AC89] too many comments a minute', () => {
  async function send(person: Person, id: string, count: number, address: () => string) {
    const statuses = [];
    for (let i = 0; i < count; i++) statuses.push((await write(person, id, 'Hello').set('X-Forwarded-For', address())).status);
    return statuses;
  }

  it('the 21st of an account is refused, whatever the address; reading is not', async () => {
    const { id } = await savedStory(anna.id);
    expect(new Set(await send(boris, id, 20, uniqueAddress))).toEqual(new Set([201]));

    const res = await write(boris, id, 'Hello').set('X-Forwarded-For', uniqueAddress());

    expect([res.status, res.body]).toEqual([429, { code: 'too_many_requests', message: 'Too many requests' }]);
    expect(await rowsOf(id)).toHaveLength(20);
    expect((await read(boris, id)).status).toBe(200);
  });

  it('the 61st of an address is refused, whatever the account', async () => {
    const { id } = await savedStory(anna.id);
    const last = await newPerson(app);
    const address = uniqueAddress();
    const statuses = await Promise.all([anna, boris, vera].map((person) => send(person, id, 20, () => address)));
    expect(new Set(statuses.flat())).toEqual(new Set([201]));

    expect((await write(last, id, 'Hello').set('X-Forwarded-For', address)).status).toBe(429);
    expect((await write(last, id, 'Hello').set('X-Forwarded-For', uniqueAddress())).status).toBe(201);
  });
});

it('[010-AC99] a guest neither reads, nor writes, nor deletes', async () => {
  const { id } = await savedStory(anna.id);
  const comment = await savedComment(id, boris.id);
  const path = `/api/stories/${id}/comments`;

  const answers = [
    await request(app).get(path),
    await request(app).post(path).send({ requestId: randomUUID(), text: 'guest' }),
    await request(app).delete(`${path}/${comment.id}`),
  ];

  expect(answers.map((res) => [res.status, res.body.code])).toEqual(Array(3).fill([401, 'login_required']));
  expect((await rowsOf(id)).map((one) => one.id)).toEqual([comment.id]);
});
