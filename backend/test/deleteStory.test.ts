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
  storage.files.clear();
  storage.refuses = false;
  await deleteStories();
  [anna, boris] = await Promise.all([newPerson(app), newPerson(app)]);
});

const remove = (person: Person, id: string) => person.delete(`/api/stories/${id}`);
const put = (fileKey: string) => storage.files.set(fileKey, { body: Buffer.from('a file'), type: 'image/jpeg', cacheControl: '' });

// a video with everything that can belong to a Story
async function fullStory(changes: Parameters<typeof savedStory>[1] = {}) {
  const story = await savedStory(anna.id, changes);
  const cover = await waitingFile(anna.id, { storyId: story.id, isCover: true });
  put(story.file.fileKey);
  put(cover.fileKey);
  await prisma.storyMention.create({ data: { storyId: story.id, accountId: boris.id, x: 1, y: 1 } });
  await watch(story.id, boris.id, { likedAt: new Date() });
  await prisma.storyComment.create({ data: { storyId: story.id, authorId: boris.id, requestId: randomUUID(), text: 'hi' } });
  return story;
}

const inDatabase = (id: string) =>
  prisma.story.findUniqueOrThrow({ where: { id }, include: { files: true, mentions: true, views: true, comments: true } });

// only the number, the author and the date, what stops a repeated sending, and for the notifications of the author
// who liked it or commented on it, and when (044)
const erased = ({ id, authorId, requestId, createdAt }: Awaited<ReturnType<typeof savedStory>>) => ({
  id,
  authorId,
  requestId,
  createdAt,
  color: null,
  postId: null,
  deletedAt: expect.any(Date),
  files: [],
  mentions: [],
  views: [{ storyId: id, viewerId: boris.id, createdAt: expect.any(Date), likedAt: expect.any(Date) }],
  comments: [{ id: expect.any(String), storyId: id, authorId: boris.id, requestId: expect.any(String), text: '', createdAt: expect.any(Date) }],
});

describe('[010-AC92] a deleted Story is erased for good', () => {
  it('with its files and everything people added to it', async () => {
    const story = await fullStory();
    const other = await savedStory(anna.id);
    put(other.file.fileKey);

    const res = await remove(anna, story.id);

    expect([res.status, res.text]).toEqual([204, '']);
    expect(await inDatabase(story.id)).toEqual(erased(story));
    await vi.waitFor(() => expect([...storage.files.keys()]).toEqual([other.file.fileKey]));
    for (const person of [anna, boris]) {
      const { stories } = (await person.get(`/api/stories?author=${anna.username}`)).body;
      expect(stories.map(({ id }: { id: string }) => id)).toEqual([other.id]);
    }
  });

  it('its files still count for the limit of files', async () => {
    const story = await fullStory();

    await remove(anna, story.id);

    expect(await prisma.storyFile.count({ where: { ownerId: anna.id } })).toBe(2);
  });

  it('when the storage is down, the files go later', async () => {
    const story = await fullStory();
    await prisma.storyFile.updateMany({ data: { createdAt: hoursAgo(6.1) } });
    storage.refuses = true;

    expect((await remove(anna, story.id)).status).toBe(204);
    expect(await inDatabase(story.id)).toEqual(erased(story));
    expect(storage.files.size).toBe(2);

    storage.refuses = false;
    await deleteUnusedStoryFiles();

    expect([storage.files.size, await prisma.storyFile.count()]).toEqual([0, 0]);
  });

  it('nothing is left of what people add at the same moment', async () => {
    const story = await fullStory();
    const write = () => boris.post(`/api/stories/${story.id}/comments`, { requestId: randomUUID(), text: 'late' });

    await Promise.all([write(), write(), write(), remove(anna, story.id), write(), write(), boris.put(`/api/stories/${story.id}/like`)]);

    const left = await inDatabase(story.id);
    expect(left).toEqual({ ...erased(story), comments: expect.any(Array) });
    // those that came in time stay without their text (044)
    expect(new Set(left.comments.map(({ text }) => text))).toEqual(new Set(['']));
  });

  it('[044-AC3] views without a like and what its author wrote there are erased as well', async () => {
    const [vera, active, ended] = [await newPerson(app), await fullStory(), await fullStory({ createdAt: hoursAgo(25) })];
    for (const { id } of [active, ended]) {
      await watch(id, vera.id);
      await prisma.storyComment.create({ data: { storyId: id, authorId: anna.id, requestId: randomUUID(), text: 'mine' } });
    }

    expect((await remove(anna, active.id)).status).toBe(204);
    expect((await anna.delete(`/api/archive/stories/${ended.id}`)).status).toBe(204);

    for (const story of [active, ended]) expect(await inDatabase(story.id)).toEqual(erased(story));
  });
});

it('[044-AC4] a deleted Story is «not found» for everybody, its author too', async () => {
  const story = await fullStory();
  const { id: comment } = await prisma.storyComment.findFirstOrThrow({ where: { storyId: story.id } });
  await remove(anna, story.id);
  const left = await inDatabase(story.id);

  const path = `/api/stories/${story.id}`;
  for (const person of [anna, boris, await newPerson(app)]) {
    const answers = [
      await person.get(`${path}/links`),
      await person.get(`${path}/viewers`),
      await person.get(`${path}/comments`),
      await person.put(`${path}/view`),
      await person.put(`${path}/like`),
      await person.delete(`${path}/like`),
      await person.post(`${path}/comments`, { requestId: randomUUID(), text: 'late' }),
      await person.delete(`${path}/comments/${comment}`),
      await person.get(`/api/archive/stories/${story.id}`),
      await person.get(`/api/stories?author=${anna.username}`),
    ];
    expect(answers.map(({ status, body }) => [status, body.code])).toEqual(answers.map(() => [404, 'not_found']));
  }
  expect(await inDatabase(story.id)).toEqual(left);
});

it('[010-AC93] the second time is not an error and changes nothing', async () => {
  const story = await fullStory();
  await remove(anna, story.id);
  const before = await inDatabase(story.id);

  expect((await remove(anna, story.id)).status).toBe(204);
  expect(await inDatabase(story.id)).toEqual(before);
});

it('[010-AC94] a Story that ended meanwhile is erased, too', async () => {
  const story = await fullStory({ createdAt: hoursAgo(24.1) });

  expect((await remove(anna, story.id)).status).toBe(204);

  expect(await inDatabase(story.id)).toEqual(erased(story));
  await vi.waitFor(() => expect(storage.files.size).toBe(0));
});

describe('[010-AC95] a Story of somebody else', () => {
  it('is not deleted: forbidden', async () => {
    const story = await fullStory();
    const before = await inDatabase(story.id);

    const res = await remove(boris, story.id);

    expect([res.status, res.body.code]).toEqual([403, 'forbidden']);
    expect([await inDatabase(story.id), storage.files.size]).toEqual([before, 2]);
  });

  it('that this person cannot see is «not found»', async () => {
    const ended = await fullStory({ createdAt: hoursAgo(24) });
    const deleted = await savedStory(anna.id, { deletedAt: new Date(), color: null });
    const before = await inDatabase(ended.id);

    for (const id of [ended.id, deleted.id, randomUUID(), 'anything', '%00']) {
      const res = await remove(boris, id);
      expect([res.status, res.body.code]).toEqual([404, 'not_found']);
    }
    expect(await inDatabase(ended.id)).toEqual(before);
  });
});

it('[010-AC99] a guest cannot delete a Story', async () => {
  const story = await fullStory();
  const before = await inDatabase(story.id);

  const res = await request(app).delete(`/api/stories/${story.id}`);

  expect([res.status, res.body.code]).toEqual([401, 'login_required']);
  expect(await inDatabase(story.id)).toEqual(before);
});
