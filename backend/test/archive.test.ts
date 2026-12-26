import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Person } from './posts.js';
import { startStorage } from './storage.js';

const storage = await startStorage();
const { createApp } = await import('../src/app.js');
const { prisma } = await import('../src/prisma.js');
const { newPerson, savedPost } = await import('./posts.js');
const { savedReel } = await import('./reels.js');
const { deleteStories, hoursAgo, savedStory, waitingFile } = await import('./stories.js');

vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();

let anna: Person;
let boris: Person;

beforeEach(async () => {
  storage.files.clear();
  await deleteStories();
  await prisma.photo.deleteMany();
  await prisma.reelFile.deleteMany();
  await prisma.post.deleteMany();
  [anna, boris] = await Promise.all([newPerson(app), newPerson(app)]);
});

const ids = (rows: { id: string }[]) => rows.map(({ id }) => id);
const expires = (link: string) => new URL(link).searchParams.get('X-Amz-Expires');

describe('the archive of the owner', () => {
  it('[016-AC1] [016-AC26] [016-AC31] shows own expired Stories and deleted posts and Reels, newest first, with a picture', async () => {
    const older = await savedStory(anna.id, { createdAt: hoursAgo(30) });
    const newer = await savedStory(anna.id, { createdAt: hoursAgo(25) });
    await savedStory(anna.id, { createdAt: hoursAgo(1) });
    await savedStory(anna.id, { createdAt: hoursAgo(40), deletedAt: new Date(), color: null });
    await savedStory(boris.id, { createdAt: hoursAgo(30) });
    const video = await savedStory(anna.id, { createdAt: hoursAgo(26) });
    await prisma.storyFile.update({ where: { id: video.file.id }, data: { kind: 'video' } });
    const cover = await waitingFile(anna.id, { storyId: video.id, isCover: true });

    const oldPost = await savedPost(anna.id, { createdAt: hoursAgo(10), deletedAt: hoursAgo(2) });
    const newPost = await savedPost(anna.id, { createdAt: hoursAgo(5), deletedAt: hoursAgo(1) });
    await savedPost(anna.id);
    await savedPost(boris.id, { deletedAt: new Date() });

    const oldReel = await savedReel(anna.id, { createdAt: hoursAgo(8), deletedAt: hoursAgo(2) });
    const newReel = await savedReel(anna.id, { createdAt: hoursAgo(4), deletedAt: hoursAgo(1) });
    await savedReel(anna.id);

    const stories = await anna.get('/api/archive/stories');
    const posts = await anna.get('/api/archive/posts');
    const reels = await anna.get('/api/archive/reels');

    expect(stories.status).toBe(200);
    expect(ids(stories.body.stories)).toEqual([newer.id, video.id, older.id]);
    expect(stories.body.stories.every((story: { kind: string }) => story.kind === 'photo' || story.kind === 'video')).toBe(true);
    expect(expires(stories.body.stories[0].picture)).toBe('900');
    expect(stories.body.stories[1].picture).toContain(cover.fileKey);

    expect(posts.status).toBe(200);
    expect(ids(posts.body.posts)).toEqual([newPost.id, oldPost.id]);
    expect(expires(posts.body.posts[0].picture)).toBe('900');

    expect(reels.status).toBe(200);
    expect(ids(reels.body.reels)).toEqual([newReel.id, oldReel.id]);
    expect(expires(reels.body.reels[0].picture)).toBe('900');
  });

  it('[016-AC7] keeps a deleted publication in the archive until the owner acts', async () => {
    const post = await savedPost(anna.id, { deletedAt: new Date() });

    const first = await anna.get('/api/archive/posts');
    const second = await anna.get('/api/archive/posts');

    expect(ids(first.body.posts)).toEqual([post.id]);
    expect(ids(second.body.posts)).toEqual([post.id]);
  });

  it('[016-AC8] gives a 15-minute link of an archived Story only to its owner', async () => {
    const story = await savedStory(anna.id, { createdAt: hoursAgo(25) });

    const own = await anna.get(`/api/archive/stories/${story.id}`);
    const other = await boris.get(`/api/archive/stories/${story.id}`);

    expect(own.status).toBe(200);
    expect(expires(own.body.links.file)).toBe('900');
    expect(other.status).toBe(404);
    expect(other.body.links).toBeUndefined();
  });

  it('[016-AC30] gives archive lists in parts of 12', async () => {
    for (let n = 0; n < 13; n++) await savedStory(anna.id, { createdAt: hoursAgo(25 + n) });

    const first = await anna.get('/api/archive/stories');
    const second = await anna.get(`/api/archive/stories?after=${first.body.next}`);

    expect(first.body.stories).toHaveLength(12);
    expect(first.body.next).toEqual(expect.any(String));
    expect(second.body.stories).toHaveLength(1);
    expect(second.body.next).toBeNull();
  });
});

describe('somebody else and a guest', () => {
  it('[016-AC2] [016-AC9] does not give another person the archive or a foreign id', async () => {
    const story = await savedStory(anna.id, { createdAt: hoursAgo(25) });
    const post = await savedPost(anna.id, { deletedAt: new Date() });
    const reel = await savedReel(anna.id, { deletedAt: new Date() });

    const stories = await boris.get('/api/archive/stories');
    const posts = await boris.get('/api/archive/posts');
    const reels = await boris.get('/api/archive/reels');

    expect(ids(stories.body.stories)).toEqual([]);
    expect(ids(posts.body.posts)).toEqual([]);
    expect(ids(reels.body.reels)).toEqual([]);
    expect((await boris.get(`/api/archive/stories/${story.id}`)).status).toBe(404);
    expect((await boris.get(`/api/archive/posts/${post.id}`)).status).toBe(404);
    expect((await boris.get(`/api/archive/reels/${reel.id}`)).status).toBe(404);
  });

  it('[016-AC4] a guest gets login_required and nothing changes', async () => {
    const story = await savedStory(anna.id, { createdAt: hoursAgo(25) });
    const post = await savedPost(anna.id, { deletedAt: new Date() });

    for (const path of ['/api/archive/stories', '/api/archive/posts', '/api/archive/reels', `/api/archive/stories/${story.id}`]) {
      const res = await request(app).get(path);
      expect([res.status, res.body.code]).toEqual([401, 'login_required']);
    }

    expect((await prisma.story.findUniqueOrThrow({ where: { id: story.id } })).deletedAt).toBeNull();
    expect((await prisma.post.findUniqueOrThrow({ where: { id: post.id } })).deletedAt).not.toBeNull();
  });
});
