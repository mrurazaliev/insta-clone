import { randomUUID } from 'node:crypto';
import { symbols } from 'pino';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startStorage } from './storage.js';

await startStorage();
const { createApp } = await import('../src/app.js');
const { logger } = await import('../src/middlewares/logger.js');
const { prisma } = await import('../src/prisma.js');
const { newPerson, savedPost, waitingPhotos } = await import('./posts.js');

// every account signs up from its own address
vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();

let anna: Awaited<ReturnType<typeof newPerson>>;

beforeEach(async () => {
  anna = await newPerson(app);
});

afterEach(() => {
  vi.restoreAllMocks();
});

const ids = (photos: { id: string }[]) => photos.map(({ id }) => id);

// the body of a request that is accepted
async function goodBody(changes: object = {}) {
  return { requestId: randomUUID(), shape: 'square', caption: 'Hello', photos: ids(await waitingPhotos(anna.id)), ...changes };
}

const postsOf = (authorId: string) => prisma.post.findMany({ where: { authorId }, include: { photos: { orderBy: { position: 'asc' } } } });

it('[005-AC13] [005-AC15] a post has its author, the caption and all photos in the order of the request', async () => {
  const photos = (await waitingPhotos(anna.id, 30)).reverse();

  const res = await anna.post('/api/posts', await goodBody({ photos: ids(photos) }));

  expect(res.status).toBe(201);
  expect(res.body).toMatchObject({ author: anna.username, own: true, shape: 'square', caption: 'Hello' });
  const [post] = await postsOf(anna.id);
  expect([post!.id, post!.caption, ids(post!.photos)]).toEqual([res.body.id, 'Hello', ids(photos)]);
  expect(res.body.photos.map((link: string) => new URL(link).pathname)).toEqual(photos.map(({ fileKey }) => `/files/${fileKey}`));
});

it.each(['', '  \n \t '])('[005-AC16] a caption of %j makes a post without a caption', async (caption) => {
  const res = await anna.post('/api/posts', await goodBody({ caption }));

  expect([res.status, res.body.caption]).toEqual([201, '']);
});

it('[005-AC90] the edges of the caption are trimmed, the lines inside stay', async () => {
  const res = await anna.post('/api/posts', await goodBody({ caption: '\r\n  one\r\n\r\n  two\nthree \n\n' }));

  expect(res.body.caption).toBe('one\n\n  two\nthree');
});

describe('[005-AC22] one sending makes one post', () => {
  it('when it is repeated', async () => {
    const body = await goodBody();
    const first = await anna.post('/api/posts', body);

    const second = await anna.post('/api/posts', body);

    expect([first.status, second.status, second.body.id]).toEqual([201, 200, first.body.id]);
    expect(await postsOf(anna.id)).toHaveLength(1);
  });

  it('when it comes several times at once', async () => {
    const body = await goodBody();

    const answers = await Promise.all(Array.from({ length: 5 }, () => anna.post('/api/posts', body)));

    expect(answers.map((res) => res.status).sort()).toEqual([200, 200, 200, 200, 201]);
    expect(new Set(answers.map((res) => res.body.id)).size).toBe(1);
    expect(await postsOf(anna.id)).toHaveLength(1);
  });

  it('when the post was deleted since, it does not come back', async () => {
    const body = await goodBody();
    const { id } = (await anna.post('/api/posts', body)).body;
    await prisma.post.update({ where: { id }, data: { deletedAt: new Date() } });

    const res = await anna.post('/api/posts', body);

    expect([res.status, res.body.code]).toEqual([404, 'not_found']);
  });

  it('the same number of another person is another sending', async () => {
    const boris = await newPerson(app);
    const body = await goodBody();
    await anna.post('/api/posts', body);

    const res = await boris.post('/api/posts', { ...body, photos: ids(await waitingPhotos(boris.id)) });

    expect([res.status, res.body.author]).toEqual([201, boris.username]);
  });
});

it('[005-AC23] a post is not created while one of its photos is not saved', async () => {
  const saved = await waitingPhotos(anna.id, 2);
  const broken = await waitingPhotos(anna.id, 1, { ready: false });

  const res = await anna.post('/api/posts', await goodBody({ photos: ids([...saved, ...broken]) }));

  expect([res.status, res.body.code]).toEqual([409, 'photos_missing']);
  expect(await postsOf(anna.id)).toEqual([]);
  // the saved ones still wait
  expect(await prisma.photo.count({ where: { id: { in: ids(saved) }, postId: null } })).toBe(2);
});

describe('[005-AC30] a wrong request past the window makes no post', () => {
  it.each<[string, () => Promise<object>]>([
    ['no photos', async () => ({ photos: [] })],
    ['31 photos', async () => ({ photos: ids(await waitingPhotos(anna.id, 31)) })],
    ['2201 characters', async () => ({ caption: '😀'.repeat(2201) })],
    ['a character the database cannot store', async () => ({ caption: 'a\u0000b' })],
    ['no caption', async () => ({ caption: undefined })],
    ['an unknown shape', async () => ({ shape: 'circle' })],
    ['no number of the sending', async () => ({ requestId: undefined })],
    ['the same photo twice', async () => { const [id] = ids(await waitingPhotos(anna.id)); return { photos: [id, id] }; }],
    ['something else instead of a photo', async () => ({ photos: [{ not: 'an id' }] })],
  ])('%s', async (_name, changes) => {
    const res = await anna.post('/api/posts', await goodBody(await changes()));

    expect([res.status, res.body.code]).toEqual([400, 'bad_request']);
    expect(await postsOf(anna.id)).toEqual([]);
  });

  it.each<[string, () => Promise<string[]>]>([
    ['a photo of somebody else', async () => ids(await waitingPhotos((await newPerson(app)).id))],
    ['a photo of another shape', async () => ids(await waitingPhotos(anna.id, 1, { shape: 'portrait' }))],
    ['a photo that does not exist', async () => [randomUUID()]],
  ])('%s', async (_name, photos) => {
    const res = await anna.post('/api/posts', await goodBody({ photos: await photos() }));

    expect([res.status, res.body.code]).toEqual([409, 'photos_missing']);
    expect(await postsOf(anna.id)).toEqual([]);
  });

  it('a photo that is in another post', async () => {
    const other = await savedPost(anna.id);

    const res = await anna.post('/api/posts', await goodBody({ photos: ids(other.photos) }));

    expect(res.body.code).toBe('photos_missing');
    expect(ids(await postsOf(anna.id))).toEqual([other.id]);
  });

  it('2200 characters are accepted, however many bytes they take', async () => {
    const caption = '😀'.repeat(2200);

    const res = await anna.post('/api/posts', await goodBody({ caption: ` ${caption} ` }));

    expect([res.status, res.body.caption]).toEqual([201, caption]);
  });
});

it('[005-AC31] another author in the request changes nothing', async () => {
  const boris = await newPerson(app);

  const res = await anna.post('/api/posts', await goodBody({ author: boris.username, authorId: boris.id, own: false }));

  expect([res.status, res.body.author]).toEqual([201, anna.username]);
  expect(await postsOf(boris.id)).toEqual([]);
});

describe('[005-AC33] no more than 20 posts an hour', () => {
  it('the 21st is refused, deleted ones count, a repeat of the last one is answered', async () => {
    for (let i = 0; i < 19; i++) await savedPost(anna.id, { deletedAt: i % 2 ? new Date() : null });
    const last = await goodBody();
    expect((await anna.post('/api/posts', last)).status).toBe(201);

    const res = await anna.post('/api/posts', await goodBody());

    expect([res.status, res.body.code]).toEqual([429, 'too_many_requests']);
    expect(await postsOf(anna.id)).toHaveLength(20);
    expect((await anna.post('/api/posts', last)).status).toBe(200);
  });

  it('posts made more than an hour ago do not count', async () => {
    const createdAt = new Date(Date.now() - 61 * 60_000);
    for (let i = 0; i < 20; i++) await savedPost(anna.id, { createdAt });

    expect((await anna.post('/api/posts', await goodBody())).status).toBe(201);
  });
});

it('[005-AC35] of 25 posts sent at once 20 are created', async () => {
  const bodies = await Promise.all(Array.from({ length: 25 }, () => goodBody()));

  const answers = await Promise.all(bodies.map((body) => anna.post('/api/posts', body)));

  expect(answers.filter((res) => res.status === 201)).toHaveLength(20);
  expect(answers.filter((res) => res.status === 429)).toHaveLength(5);
  expect(await postsOf(anna.id)).toHaveLength(20);
});

it('[005-AC66] a guest cannot create a post', async () => {
  const res = await request(app).post('/api/posts').send(await goodBody());

  expect([res.status, res.body.code]).toEqual([401, 'login_required']);
  expect(await postsOf(anna.id)).toEqual([]);
});

it('the caption does not get into the log when the database refuses the post', async () => {
  // what is really written, after the logger has prepared it
  const lines: string[] = [];
  const stream = (logger as unknown as Record<symbol, { write: (line: string) => void }>)[symbols.streamSym]!;
  vi.spyOn(stream, 'write').mockImplementation((line) => void lines.push(line));
  logger.level = 'error';
  const secret = 'nobody should read this';
  await prisma.$executeRaw`ALTER TABLE "Post" ADD CONSTRAINT "refusal_of_the_test" CHECK (caption <> 'nobody should read this')`;

  try {
    expect((await anna.post('/api/posts', await goodBody({ caption: secret }))).status).toBe(500);
  } finally {
    logger.level = 'silent';
    await prisma.$executeRaw`ALTER TABLE "Post" DROP CONSTRAINT "refusal_of_the_test"`;
  }

  expect(lines).toHaveLength(1);
  expect(lines[0]).toContain('refusal_of_the_test');
  expect(lines[0]).not.toContain(secret);
});
