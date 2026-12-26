import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { startStorage } from './storage.js';

await startStorage();
const { createApp } = await import('../src/app.js');
const { prisma } = await import('../src/prisma.js');
const { newPerson } = await import('./posts.js');
const { deleteStories, hoursAgo, savedStory, waitingFile } = await import('./stories.js');

// every account signs up from its own address
vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();

let anna: Awaited<ReturnType<typeof newPerson>>;
let boris: typeof anna;

beforeEach(async () => {
  await deleteStories();
  anna = await newPerson(app);
  boris = await newPerson(app);
});

// the body of a request that is accepted
async function goodBody(changes: object = {}) {
  return { requestId: randomUUID(), file: (await waitingFile(anna.id)).id, color: '#a1b2c3', mentions: [], ...changes };
}

const storiesOf = (authorId: string) => prisma.story.findMany({ where: { authorId }, include: { files: true, mentions: true } });
const at = (username: string, x = 50, y = 50) => ({ username, x, y });

it('[010-AC24] a Story has its author, the file, the colour and the mentions', async () => {
  const vera = await newPerson(app);
  const body = await goodBody({ mentions: [at(boris.username, 0, 100), at(vera.username, 12.5, 40)] });

  const res = await anna.post('/api/stories', body);

  expect(res.status).toBe(201);
  expect(res.body).toEqual({
    id: expect.any(String),
    kind: 'photo',
    color: '#a1b2c3',
    createdAt: expect.any(String),
    picture: expect.any(String),
    mentions: expect.arrayContaining([at(boris.username, 0, 100), at(vera.username, 12.5, 40)]),
    liked: false,
    comments: 0,
    views: 0,
  });
  const [story] = await storiesOf(anna.id);
  expect([story!.id, story!.files.map(({ id }) => id), story!.mentions.length]).toEqual([res.body.id, [body.file], 2]);
});

describe('[010-AC32] one sending makes one Story', () => {
  it('when it is repeated', async () => {
    const body = await goodBody({ mentions: [at(boris.username)] });
    const first = await anna.post('/api/stories', body);

    const second = await anna.post('/api/stories', body);

    // the link to the picture is signed anew every second
    expect([first.status, second.status, second.body]).toEqual([201, 200, { ...first.body, picture: expect.any(String) }]);
    expect(await storiesOf(anna.id)).toHaveLength(1);
  });

  it('when it comes several times at once', async () => {
    const body = await goodBody();

    const answers = await Promise.all(Array.from({ length: 5 }, () => anna.post('/api/stories', body)));

    expect(answers.map((res) => res.status).sort()).toEqual([200, 200, 200, 200, 201]);
    expect(new Set(answers.map((res) => res.body.id)).size).toBe(1);
  });

  it.each([
    ['was deleted', { deletedAt: new Date(), color: null }],
    ['has ended', { createdAt: hoursAgo(24) }],
  ])('when the Story %s since, it does not come back', async (_name, changes) => {
    const { requestId } = await savedStory(anna.id, changes);

    const res = await anna.post('/api/stories', await goodBody({ requestId }));

    expect([res.status, res.body.code]).toEqual([404, 'not_found']);
    expect(await storiesOf(anna.id)).toHaveLength(1);
  });

  it('the same number of another person is another sending', async () => {
    const { requestId } = await savedStory(boris.id);

    expect((await anna.post('/api/stories', await goodBody({ requestId }))).status).toBe(201);
  });
});

describe('[010-AC43] a wrong request past the window makes no Story', () => {
  it.each<[string, () => object | Promise<object>]>([
    ['no file', () => ({ file: undefined })],
    ['something else instead of a file', () => ({ file: 'photo.jpg' })],
    ['no number of the sending', () => ({ requestId: undefined })],
    ['no colour', () => ({ color: undefined })],
    ['a colour that is not one', () => ({ color: 'url(https://example.com)' })],
    ['a colour with something after it', () => ({ color: '#a1b2c3;' })],
    ['no list of mentions', () => ({ mentions: undefined })],
    ['11 mentions', async () => ({ mentions: await Promise.all(Array.from({ length: 11 }, async () => at((await newPerson(app)).username))) })],
    ['an account that does not exist', () => ({ mentions: [at(boris.username), at('nobody.here')] })],
    ['a name that cannot be one', () => ({ mentions: [at('a\u0000b')] })],
    ['the same person twice', () => ({ mentions: [at(boris.username), at(boris.username.toUpperCase(), 1, 1)] })],
    ['the author', () => ({ mentions: [at(anna.username)] })],
    ['a sticker to the left of the frame', () => ({ mentions: [at(boris.username, -0.1)] })],
    ['a sticker under the frame', () => ({ mentions: [at(boris.username, 50, 100.1)] })],
    ['a sticker without a place', () => ({ mentions: [{ username: boris.username }] })],
  ])('%s', async (_name, changes) => {
    const res = await anna.post('/api/stories', await goodBody(await changes()));

    expect([res.status, res.body.code]).toEqual([400, 'bad_request']);
    expect(await storiesOf(anna.id)).toEqual([]);
  });

  it.each<[string, () => Promise<object>]>([
    ['a video without its first frame', async () => ({ file: (await waitingFile(anna.id, { kind: 'video' })).id })],
    ['a photo with a first frame', async () => ({ cover: (await waitingFile(anna.id)).id })],
    ['a video as its own first frame', async () => {
      const { id } = await waitingFile(anna.id, { kind: 'video' });
      return { file: id, cover: id };
    }],
    ['a video as a first frame', async () => ({
      file: (await waitingFile(anna.id, { kind: 'video' })).id,
      cover: (await waitingFile(anna.id, { kind: 'video' })).id,
    })],
    ['a first frame of somebody else', async () => ({
      file: (await waitingFile(anna.id, { kind: 'video' })).id,
      cover: (await waitingFile(boris.id)).id,
    })],
    ['a first frame that was not saved', async () => ({
      file: (await waitingFile(anna.id, { kind: 'video' })).id,
      cover: (await waitingFile(anna.id, { ready: false })).id,
    })],
  ])('%s', async (_name, files) => {
    const body = await goodBody(await files());

    const res = await anna.post('/api/stories', body);

    expect([res.status, res.body.code]).toEqual([409, 'files_missing']);
    expect(await storiesOf(anna.id)).toEqual([]);
    // the file still waits: a request with the right files can use it
    expect(await prisma.storyFile.findUnique({ where: { id: body.file } })).toMatchObject({ storyId: null, isCover: false });
  });

  it('something else instead of a first frame', async () => {
    const res = await anna.post('/api/stories', await goodBody({ cover: 'cover.jpg' }));

    expect([res.status, res.body.code]).toEqual([400, 'bad_request']);
    expect(await storiesOf(anna.id)).toEqual([]);
  });

  it('a video with its first frame is accepted', async () => {
    const video = await waitingFile(anna.id, { kind: 'video' });
    const cover = await waitingFile(anna.id);

    const res = await anna.post('/api/stories', await goodBody({ file: video.id, cover: cover.id }));

    expect([res.status, res.body.kind]).toEqual([201, 'video']);
    const [story] = await storiesOf(anna.id);
    expect(new Map(story!.files.map(({ id, isCover }) => [id, isCover]))).toEqual(new Map([[video.id, false], [cover.id, true]]));
  });

  it('10 mentions are accepted', async () => {
    const mentions = await Promise.all(Array.from({ length: 10 }, async () => at((await newPerson(app)).username)));

    const res = await anna.post('/api/stories', await goodBody({ mentions }));

    expect([res.status, res.body.mentions.length]).toEqual([201, 10]);
  });

  it.each<[string, () => Promise<{ id: string }>]>([
    ['a file of somebody else', () => waitingFile(boris.id)],
    ['a file that is in another Story', async () => (await savedStory(anna.id, { createdAt: hoursAgo(30) })).file],
    ['a file that was not saved', () => waitingFile(anna.id, { ready: false })],
  ])('%s', async (_name, file) => {
    const { id } = await file();
    const before = await storiesOf(anna.id);

    const res = await anna.post('/api/stories', await goodBody({ file: id, mentions: [at(boris.username)] }));

    expect([res.status, res.body.code]).toEqual([409, 'files_missing']);
    expect(await storiesOf(anna.id)).toEqual(before);
  });
});

it('[010-AC43] two Stories sent at once with the same file: only one gets it', async () => {
  const body = await goodBody();

  const answers = await Promise.all([body, { ...body, requestId: randomUUID() }].map((sent) => anna.post('/api/stories', sent)));

  expect(answers.map((res) => res.status).sort()).toEqual([201, 409]);
  expect(answers.find((res) => res.status === 409)!.body.code).toBe('files_missing');
  const stories = await storiesOf(anna.id);
  expect(stories.map(({ files }) => files.map(({ id }) => id))).toEqual([[body.file]]);
});

it('[010-AC48] the window learns that its file is gone', async () => {
  const res = await anna.post('/api/stories', await goodBody({ file: randomUUID() }));

  expect([res.status, res.body]).toEqual([409, { code: 'files_missing', message: expect.any(String) }]);
});

it('[010-AC44] another author in the request changes nothing', async () => {
  const res = await anna.post('/api/stories', await goodBody({ author: boris.username, authorId: boris.id }));

  expect(res.status).toBe(201);
  expect([(await storiesOf(anna.id)).length, (await storiesOf(boris.id)).length]).toEqual([1, 0]);
});

describe('[010-AC46] no more than 20 Stories an hour', () => {
  it('the 21st is refused, deleted ones count, a repeat of the last one is answered', async () => {
    for (let i = 0; i < 19; i++) await savedStory(anna.id, i % 2 ? { deletedAt: new Date(), color: null } : {});
    const last = await goodBody();
    expect((await anna.post('/api/stories', last)).status).toBe(201);

    const res = await anna.post('/api/stories', await goodBody());

    expect([res.status, res.body.code]).toEqual([429, 'too_many_requests']);
    expect(await storiesOf(anna.id)).toHaveLength(20);
    expect((await anna.post('/api/stories', last)).status).toBe(200);
  });

  it('Stories made more than an hour ago do not count', async () => {
    for (let i = 0; i < 20; i++) await savedStory(anna.id, { createdAt: hoursAgo(1.1) });

    expect((await anna.post('/api/stories', await goodBody())).status).toBe(201);
  });

  it('of 25 sent at once 20 are created', async () => {
    const bodies = await Promise.all(Array.from({ length: 25 }, () => goodBody()));

    const answers = await Promise.all(bodies.map((body) => anna.post('/api/stories', body)));

    expect(answers.filter((res) => res.status === 201)).toHaveLength(20);
    expect(answers.filter((res) => res.status === 429)).toHaveLength(5);
  });
});

it('[010-AC99] a guest cannot create a Story', async () => {
  const res = await request(app).post('/api/stories').send(await goodBody());

  expect([res.status, res.body.code]).toEqual([401, 'login_required']);
  expect(await prisma.story.count()).toBe(0);
});
