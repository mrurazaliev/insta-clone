import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { startStorage } from './storage.js';

const storage = await startStorage();
const { createApp } = await import('../src/app.js');
const { prisma } = await import('../src/prisma.js');
const { deleteUnusedStoryFiles } = await import('../src/services/storyFile.service.js');
const { newPerson } = await import('./posts.js');
const { deleteStories, hoursAgo, savedStory, waitingFile, watch } = await import('./stories.js');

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

const storiesOf = (author: Person, viewer: Person) => viewer.get(`/api/stories?author=${author.username}`);
const ids = (stories: { id: string }[]) => stories.map(({ id }) => id);
const links = (id: string, viewer: Person) => viewer.get(`/api/stories/${id}/links`);

it('[010-AC49] [010-AC57] only the unseen Stories of this author, from old to new', async () => {
  const newest = await savedStory(anna.id, { createdAt: hoursAgo(1) });
  const oldest = await savedStory(anna.id, { createdAt: hoursAgo(3) });
  const seen = await savedStory(anna.id, { createdAt: hoursAgo(2) });
  await watch(seen.id, boris.id);
  await savedStory(boris.id);

  const res = await storiesOf(anna, boris);

  expect([res.status, res.body.author, res.body.own, ids(res.body.stories)]).toEqual([200, anna.username, false, [oldest.id, newest.id]]);
});

it('[010-AC57] the author gets all active ones, from old to new', async () => {
  const newest = await savedStory(anna.id, { createdAt: hoursAgo(1) });
  const oldest = await savedStory(anna.id, { createdAt: hoursAgo(23.9) });
  await savedStory(anna.id, { createdAt: hoursAgo(24) });
  await savedStory(anna.id, { deletedAt: new Date(), color: null });

  const res = await storiesOf(anna, anna);

  expect([res.body.own, ids(res.body.stories)]).toEqual([true, [oldest.id, newest.id]]);
});

it('the name in the address can be written in capitals', async () => {
  await savedStory(anna.id);

  expect((await boris.get(`/api/stories?author=${anna.username.toUpperCase()}`)).body.author).toBe(anna.username);
});

it('[010-AC58] nobody there, nothing there, everything seen: the same answer', async () => {
  const [ended, deleted, watched] = await Promise.all([newPerson(app), newPerson(app), newPerson(app)]);
  await savedStory(ended.id, { createdAt: hoursAgo(24) });
  await savedStory(deleted.id, { deletedAt: new Date(), color: null });
  await watch((await savedStory(watched.id)).id, boris.id);

  const answers = [];
  for (const name of ['nobody.here', '%00', 'not%20a%20name', anna.username, ended.username, deleted.username, watched.username]) {
    const { status, body } = await boris.get(`/api/stories?author=${name}`);
    answers.push([status, body]);
  }

  expect(answers).toEqual(Array(7).fill([404, { code: 'not_found', message: 'Not found' }]));
  // the author without Stories too
  expect((await storiesOf(anna, anna)).status).toBe(404);
});

describe('[010-AC100] a Story has only what the viewer shows', () => {
  it('for another person', async () => {
    const vera = await newPerson(app);
    const { id, createdAt, file } = await savedStory(anna.id, {});
    await prisma.storyMention.create({ data: { storyId: id, accountId: vera.id, x: 10, y: 90.5 } });
    await watch(id, vera.id, { likedAt: new Date() });
    await prisma.storyComment.create({ data: { storyId: id, authorId: vera.id, requestId: randomUUID(), text: 'secret' } });

    const res = await storiesOf(anna, boris);

    expect(res.body).toEqual({
      author: anna.username,
      authorAvatar: null,
      own: false,
      stories: [
        {
          id,
          kind: 'photo',
          color: '#102030',
          createdAt: createdAt.toISOString(),
          picture: expect.stringContaining(file.fileKey),
          mentions: [{ username: vera.username, x: 10, y: 90.5 }],
          liked: false,
          comments: 1,
        },
      ],
    });
    // the author sees one thing more
    expect((await storiesOf(anna, anna)).body.stories).toEqual([{ ...res.body.stories[0], views: 1 }]);
  });

  it('links to its files work for 15 minutes and open them', async () => {
    const photo = await savedStory(anna.id);
    storage.files.set(photo.file.fileKey, { body: Buffer.from('a photo'), type: 'image/jpeg', cacheControl: '' });

    const res = await links(photo.id, boris);

    expect([res.status, res.body]).toEqual([200, { file: expect.any(String), cover: null }]);
    expect(new URL(res.body.file).searchParams.get('X-Amz-Expires')).toBe('900');
    expect(await (await fetch(res.body.file)).text()).toBe('a photo');
  });

  it('a video has its first frame too', async () => {
    const story = await savedStory(anna.id);
    await prisma.storyFile.update({ where: { id: story.file.id }, data: { kind: 'video' } });
    const cover = await waitingFile(anna.id, { storyId: story.id, isCover: true });

    const res = await links(story.id, boris);

    expect((await storiesOf(anna, boris)).body.stories[0].kind).toBe('video');
    expect([res.body.file, res.body.cover]).toEqual([expect.stringContaining(story.file.fileKey), expect.stringContaining(cover.fileKey)]);
  });
});

it('[010-AC60] an unseen Story and an own one get new links as often as they are asked for', async () => {
  const { id } = await savedStory(anna.id);

  for (const person of [boris, boris, anna, anna]) expect((await links(id, person)).status).toBe(200);
});

it('[010-AC61] [010-AC67] a Story that was seen gets no new link and is not in the list, for the others it stays', async () => {
  const vera = await newPerson(app);
  const { id } = await savedStory(anna.id);
  await watch(id, boris.id);

  const res = await links(id, boris);

  expect([res.status, res.body.code]).toEqual([404, 'not_found']);
  expect((await storiesOf(anna, boris)).status).toBe(404);
  for (const person of [vera, anna]) {
    expect((await links(id, person)).status).toBe(200);
    expect(ids((await storiesOf(anna, person)).body.stories)).toEqual([id]);
  }
});

it('[010-AC59] [010-AC96] a Story that ended, was deleted or never was gets no link, for its author too', async () => {
  const ended = await savedStory(anna.id, { createdAt: hoursAgo(24) });
  const deleted = await savedStory(anna.id, { deletedAt: new Date(), color: null });

  for (const id of [ended.id, deleted.id, randomUUID(), 'anything', '%00']) {
    for (const person of [anna, boris]) {
      const res = await links(id, person);
      expect([res.status, res.body]).toEqual([404, { code: 'not_found', message: 'Not found' }]);
    }
  }
});

it('[010-AC47] a file that waits for its Story gets no link by its id, for its owner too', async () => {
  const { id } = await waitingFile(anna.id);

  for (const person of [anna, boris]) expect((await links(id, person)).status).toBe(404);
});

it('[010-AC97] a Story that ended is kept whole for the archive', async () => {
  const { id, file } = await savedStory(anna.id, { createdAt: hoursAgo(48) });
  await prisma.storyFile.update({ where: { id: file.id }, data: { createdAt: hoursAgo(48) } });
  storage.files.set(file.fileKey, { body: Buffer.from('a photo'), type: 'image/jpeg', cacheControl: '' });
  await prisma.storyMention.create({ data: { storyId: id, accountId: boris.id, x: 1, y: 1 } });
  await watch(id, boris.id, { likedAt: new Date() });
  await prisma.storyComment.create({ data: { storyId: id, authorId: boris.id, requestId: randomUUID(), text: 'hi' } });
  const whole = { where: { id }, include: { files: true, mentions: true, views: true, comments: true } };
  const before = await prisma.story.findUnique(whole);

  await storiesOf(anna, boris);
  await deleteUnusedStoryFiles();

  expect(await prisma.story.findUnique(whole)).toEqual(before);
  expect([before!.files, before!.mentions, before!.views, before!.comments].map((rows) => rows.length)).toEqual([1, 1, 1, 1]);
  expect(storage.files.has(file.fileKey)).toBe(true);
});

it('[010-AC99] a guest gets neither Stories nor links', async () => {
  const { id } = await savedStory(anna.id);

  for (const path of [`/api/stories?author=${anna.username}`, `/api/stories/${id}/links`]) {
    const res = await request(app).get(path);
    expect([res.status, res.body]).toEqual([401, { code: 'login_required', message: expect.any(String) }]);
  }
});
