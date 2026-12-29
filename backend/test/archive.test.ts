import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Person } from './posts.js';
import { startStorage } from './storage.js';

const storage = await startStorage();
const { createApp } = await import('../src/app.js');
const { prisma } = await import('../src/prisma.js');
const { newPerson, savedPost, videoOf, waitingPhotos } = await import('./posts.js');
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
    expect(posts.body.posts[0].photos).toBe(1);

    expect(reels.status).toBe(200);
    expect(ids(reels.body.reels)).toEqual([newReel.id, oldReel.id]);
    expect(expires(reels.body.reels[0].picture)).toBe('900');
  });

  it('[016-AC26] an archived post still gives the video of a photo', async () => {
    const post = await savedPost(anna.id, { deletedAt: new Date() });
    const video = await videoOf(post.photos[0]!.id);

    const res = await anna.get(`/api/archive/posts/${post.id}`);

    expect(res.status).toBe(200);
    expect(res.body.videos).toEqual([{ link: expect.stringContaining(video.fileKey), hasSound: true }]);
    expect(expires(res.body.videos[0].link)).toBe('900');
  });

  it('[016-AC26] gives the real number of photos in an archived post', async () => {
    const post = await savedPost(anna.id, { deletedAt: new Date() });
    await waitingPhotos(anna.id, 1, { postId: post.id, position: 1 });
    await waitingPhotos(anna.id, 1, { postId: post.id, position: 2 });

    const res = await anna.get('/api/archive/posts');

    expect(res.body.posts[0].photos).toBe(3);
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

  it('[016-AC31] a Story without a file does not break the archive and is not listed', async () => {
    const bare = await prisma.story.create({
      data: { authorId: anna.id, requestId: randomUUID(), color: '#102030', createdAt: hoursAgo(25) },
    });
    const photo = await savedStory(anna.id, { createdAt: hoursAgo(26) });

    const list = await anna.get('/api/archive/stories');

    expect(list.status).toBe(200);
    expect(ids(list.body.stories)).toEqual([photo.id]);
    expect((await anna.get(`/api/archive/stories/${bare.id}`)).status).toBe(404);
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

describe('restore and erase for good', () => {
  it('[016-AC5] [016-AC27] restores a post and a Reel with likes, comments, reposts and the old date', async () => {
    const createdAt = hoursAgo(6);
    const post = await savedPost(anna.id, { createdAt, deletedAt: hoursAgo(1) });
    const reel = await savedReel(anna.id, { createdAt, deletedAt: hoursAgo(1) });
    await prisma.postLike.create({ data: { postId: post.id, accountId: boris.id } });
    await prisma.postComment.create({ data: { postId: post.id, authorId: boris.id, requestId: randomUUID(), text: 'kept' } });
    await prisma.repost.create({ data: { postId: post.id, accountId: boris.id } });
    await prisma.postLike.create({ data: { postId: reel.id, accountId: boris.id } });

    expect((await anna.post(`/api/archive/posts/${post.id}/restore`)).status).toBe(204);
    expect((await anna.post(`/api/archive/reels/${reel.id}/restore`)).status).toBe(204);

    const livePost = await anna.get(`/api/posts/${post.id}`);
    const liveReel = await anna.get(`/api/posts/${reel.id}`);
    expect(livePost.status).toBe(200);
    expect(liveReel.status).toBe(200);
    expect(new Date(livePost.body.createdAt).toISOString()).toBe(createdAt.toISOString());
    expect([livePost.body.likes, livePost.body.comments, livePost.body.reposts]).toEqual([1, 1, 1]);
    expect(liveReel.body.likes).toBe(1);
    expect(ids((await anna.get('/api/archive/posts')).body.posts)).toEqual([]);
    expect(ids((await anna.get('/api/archive/reels')).body.reels)).toEqual([]);

    const newer = await savedPost(anna.id, { createdAt: hoursAgo(1) });
    const older = [reel.id, post.id].toSorted().toReversed();
    const grid = await anna.get(`/api/profiles/${anna.username}/posts`);
    expect(ids(grid.body.posts)).toEqual([newer.id, ...older]);
  });

  it('[016-AC6] erases a deleted post and a Reel so they cannot be restored', async () => {
    const post = await savedPost(anna.id, { deletedAt: new Date() });
    const reel = await savedReel(anna.id, { deletedAt: new Date() });
    for (const key of [...post.photos.flatMap(({ fileKey, smallKey }) => [fileKey, smallKey]), reel.video.fileKey, reel.cover.fileKey, reel.cover.smallKey!]) {
      storage.files.set(key, { body: Buffer.from('a file'), type: 'image/jpeg', cacheControl: '' });
    }

    expect((await anna.delete(`/api/archive/posts/${post.id}`)).status).toBe(204);
    expect((await anna.delete(`/api/archive/reels/${reel.id}`)).status).toBe(204);

    expect(await prisma.post.findUnique({ where: { id: post.id } })).toBeNull();
    expect(await prisma.post.findUnique({ where: { id: reel.id } })).toBeNull();
    expect((await anna.post(`/api/archive/posts/${post.id}/restore`)).status).toBe(404);
    expect((await anna.get(`/api/posts/${post.id}`)).status).toBe(404);
  });

  it('[016-AC6] erases the video of a photo together with the post', async () => {
    const post = await savedPost(anna.id, { deletedAt: new Date() });
    const video = await videoOf(post.photos[0]!.id);
    for (const key of [post.photos[0]!.fileKey, post.photos[0]!.smallKey, video.fileKey]) {
      storage.files.set(key, { body: Buffer.from('a file'), type: 'image/jpeg', cacheControl: '' });
    }

    expect((await anna.delete(`/api/archive/posts/${post.id}`)).status).toBe(204);

    await vi.waitFor(() => expect(storage.files.has(video.fileKey)).toBe(false));
    // the row belongs to no post, cannot be used again and waits for the cleaning
    expect(await prisma.photo.findUnique({ where: { id: post.photos[0]!.id } })).toMatchObject({ postId: null, ready: false });
  });

  it('[016-AC28] erases an expired Story for good and does not restore it to active', async () => {
    const story = await savedStory(anna.id, { createdAt: hoursAgo(25) });

    expect((await anna.post(`/api/archive/stories/${story.id}/restore`)).status).toBe(404);
    expect((await anna.delete(`/api/archive/stories/${story.id}`)).status).toBe(204);

    expect((await prisma.story.findUniqueOrThrow({ where: { id: story.id } })).deletedAt).not.toBeNull();
    expect(ids((await anna.get('/api/archive/stories')).body.stories)).toEqual([]);
    expect((await anna.get(`/api/stories?author=${anna.username}`)).status).toBe(404);
  });

  it('[016-AC7] [016-AC9] a foreign restore or erase changes nothing, and a guest is refused', async () => {
    const post = await savedPost(anna.id, { deletedAt: new Date() });
    const story = await savedStory(anna.id, { createdAt: hoursAgo(25) });

    expect((await boris.post(`/api/archive/posts/${post.id}/restore`)).status).toBe(404);
    expect((await boris.delete(`/api/archive/posts/${post.id}`)).status).toBe(404);
    expect((await boris.delete(`/api/archive/stories/${story.id}`)).status).toBe(404);
    expect((await prisma.post.findUniqueOrThrow({ where: { id: post.id } })).deletedAt).not.toBeNull();
    expect((await prisma.story.findUniqueOrThrow({ where: { id: story.id } })).deletedAt).toBeNull();

    expect((await request(app).post(`/api/archive/posts/${post.id}/restore`)).status).toBe(401);
    expect((await request(app).delete(`/api/archive/posts/${post.id}`)).status).toBe(401);
  });
});
