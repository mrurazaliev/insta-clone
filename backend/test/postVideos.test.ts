import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { startStorage } from './storage.js';
import { clip, largest, makeVideo, ofWeight, openVideo, tooTall, tooWide, vp9, webm } from './videos/videos.js';

const storage = await startStorage();
const { createApp } = await import('../src/app.js');
const { prisma } = await import('../src/prisma.js');
const { deleteUnusedPhotos } = await import('../src/services/photo.service.js');
const { newPerson, savedPost, videoOf, waitingPhotos } = await import('./posts.js');
const { readChat } = await import('./chats.js');
const { hoursAgo, savedReel } = await import('./reels.js');
const { follow } = await import('./stories.js');
const { makePrivate } = await import('./strangers.js');

// every account signs up from its own address
vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();
const megabyte = 1024 * 1024;

let anna: Awaited<ReturnType<typeof newPerson>>;
let boris: Awaited<ReturnType<typeof newPerson>>;

beforeEach(async () => {
  storage.files.clear();
  storage.refuses = false;
  storage.beforeDelete = async () => {};
  // photos of other tests must not be cleaned here, and their posts have none left
  await prisma.photo.deleteMany();
  await prisma.post.deleteMany();
  [anna, boris] = await Promise.all([newPerson(app), newPerson(app)]);
});

const sendVideo = (photoId: string, body: Buffer | string = clip, cookie = anna.cookie) =>
  request(app).post(`/api/photos/${photoId}/video`).set({ Cookie: cookie, 'Content-Type': 'video/mp4' }).send(body);

const findVideo = (photoId: string) => prisma.postVideo.findUnique({ where: { photoId } });

const publish = (photos: { id: string }[]) =>
  anna.post('/api/posts', { requestId: randomUUID(), shape: 'square', caption: '', photos: photos.map(({ id }) => id) });

// a post of Anna whose first slide is a video, and a second one with a photo
async function postWithVideo() {
  const post = await savedPost(anna.id);
  const [second] = await waitingPhotos(anna.id, 1, { postId: post.id, position: 1 });
  return { ...post, photos: [...post.photos, second!], video: await videoOf(post.photos[0]!.id) };
}

const keyOf = (link: string) => new URL(link).pathname.split('/').at(-1);

describe('[029-AC15] a wrong, long, heavy, large or damaged video is refused', () => {
  it.each([
    ['a WebM', 'type', async () => webm],
    ['nothing', 'type', async () => ''],
    ['a video of another codec', 'type', async () => vp9],
    ['a video that was cut off', 'broken', async () => clip.subarray(0, clip.length / 2)],
    ['wider than 720 px', 'size', async () => tooWide],
    ['higher than 1280 px', 'size', async () => tooTall],
    ['one byte over 10 MB', 'weight', async () => ofWeight(clip, 10 * megabyte + 1)],
    ['61 seconds', 'length', () => makeVideo(largest, { pictures: Array.from({ length: 61 }, () => 1) })],
  ])('%s', async (_name, reason, make) => {
    const [photo] = await waitingPhotos(anna.id);

    const res = await sendVideo(photo!.id, await make());

    expect([res.status, res.body]).toEqual([422, { code: 'video_rejected', message: 'Video rejected', reason }]);
    expect([storage.files.size, await findVideo(photo!.id)]).toEqual([0, null]);
  });

  it('an accepted one is put together anew, also when it lies on its side', async () => {
    const photos = await waitingPhotos(anna.id, 2);
    const sent = await makeVideo(clip, { tags: { title: 'SecretTitle' }, rotation: 90 });
    expect(sent.includes('SecretTitle')).toBe(true);

    const res = await sendVideo(photos[0]!.id, sent);
    await sendVideo(photos[1]!.id, largest);

    expect([res.status, res.body]).toEqual([201, { id: photos[0]!.id }]);
    const saved = (await findVideo(photos[0]!.id))!;
    expect(saved).toMatchObject({ ready: true, hasSound: true });
    const { body, type, cacheControl } = storage.files.get(saved.fileKey)!;
    expect([type, cacheControl, body.includes('SecretTitle')]).toEqual(['video/mp4', 'private, max-age=900', false]);
    expect((await openVideo(body)).pictures.packets).toHaveLength(10);
    expect(await findVideo(photos[1]!.id)).toMatchObject({ hasSound: false });
  });
});

describe('[029-AC16] whose video, how many and how often', () => {
  it('a guest cannot send a video', async () => {
    const [photo] = await waitingPhotos(anna.id);

    const res = await request(app).post(`/api/photos/${photo!.id}/video`).set('Content-Type', 'video/mp4').send(clip);

    expect([res.status, res.body.code]).toEqual([401, 'login_required']);
  });

  it('only a photo that is mine and waits can get a video', async () => {
    const [foreign] = await waitingPhotos(boris.id);
    const [notSaved] = await waitingPhotos(anna.id, 1, { ready: false });
    const used = (await savedPost(anna.id)).photos[0];

    for (const id of [foreign!.id, notSaved!.id, used!.id, randomUUID(), 'no-id']) {
      const res = await sendVideo(id);
      expect([res.status, res.body.code], id).toEqual([409, 'photos_missing']);
    }
    expect([storage.files.size, await prisma.postVideo.count()]).toEqual([0, 0]);
  });

  it('the same video sent again changes nothing', async () => {
    const [photo] = await waitingPhotos(anna.id);
    await sendVideo(photo!.id);
    const first = await findVideo(photo!.id);

    const again = await sendVideo(photo!.id, largest);

    expect([again.status, again.body]).toEqual([201, { id: photo!.id }]);
    expect([await findVideo(photo!.id), storage.files.size]).toEqual([first, 1]);
  });

  it('a video that the storage did not take can be sent again', async () => {
    const [photo] = await waitingPhotos(anna.id);
    storage.refuses = true;
    expect((await sendVideo(photo!.id)).status).toBe(503);
    expect(await findVideo(photo!.id)).toMatchObject({ ready: false });
    const early = await publish([photo!]);
    expect([early.status, early.body.code]).toEqual([409, 'photos_missing']);

    storage.refuses = false;
    expect((await sendVideo(photo!.id)).status).toBe(201);

    expect((await publish([photo!])).status).toBe(201);
    expect(storage.files.has((await findVideo(photo!.id))!.fileKey)).toBe(true);
  });

  it('a post takes 5 videos among its photos and not 6', async () => {
    const photos = await waitingPhotos(anna.id, 7);
    for (const { id } of photos.slice(0, 6)) await videoOf(id);

    const tooMany = await publish(photos);
    expect([tooMany.status, tooMany.body.code]).toEqual([400, 'bad_request']);
    expect(await prisma.post.count({ where: { authorId: anna.id } })).toBe(0);

    const res = await publish(photos.slice(1));
    expect(res.status).toBe(201);
    expect(res.body.videos.map((video: object | null) => video !== null)).toEqual([true, true, true, true, true, false]);
  });

  it('the 61st video in an hour is refused, older ones do not count', async () => {
    const photos = await waitingPhotos(anna.id, 62);
    await prisma.postVideo.createMany({ data: photos.slice(0, 60).map(({ id }) => ({ photoId: id, fileKey: randomUUID(), hasSound: true })) });

    const res = await sendVideo(photos[60]!.id);
    expect([res.status, res.body.code]).toEqual([429, 'too_many_requests']);
    expect(storage.files.size).toBe(0);

    await prisma.postVideo.update({ where: { photoId: photos[0]!.id }, data: { createdAt: hoursAgo(1.1) } });
    expect((await sendVideo(photos[61]!.id)).status).toBe(201);
  });
});

describe('[029-AC14] where the video of a post is seen', () => {
  it('a post has a link to it in the place of its slide', async () => {
    const { id, video, photos } = await postWithVideo();
    const { body } = await anna.get(`/api/posts/${id}`);

    expect(body.videos).toEqual([{ link: expect.any(String), hasSound: true }, null]);
    expect(keyOf(body.videos[0].link)).toBe(video.fileKey);
    expect(body.photos.map(keyOf)).toEqual(photos.map(({ fileKey }) => fileKey));
    expect(body.video).toBeNull();
    expect((await anna.get('/api/feed')).body.posts[0]).toMatchObject({ id, videos: [{ hasSound: true }, null] });
  });

  it('a grid shows its cover and says that it is a video, but only of a first slide', async () => {
    const { id, photos } = await postWithVideo();
    const second = await savedPost(anna.id);
    const [last] = await waitingPhotos(anna.id, 1, { postId: second.id, position: 1 });
    await videoOf(last!.id);

    for (const address of [`/api/profiles/${anna.username}/posts`, '/api/explore']) {
      const { posts } = (await boris.get(address)).body;
      const find = (wanted: string) => posts.find((post: { id: string }) => post.id === wanted);
      expect(find(id), address).toMatchObject({ isVideo: true, photos: 2 });
      expect(keyOf(find(id).photo)).toBe(photos[0]!.smallKey);
      expect(find(second.id), address).toMatchObject({ isVideo: false, photos: 2 });
    }
  });

  it('a chat shows its cover', async () => {
    const { id, photos } = await postWithVideo();
    await anna.post(`/api/chats/with/${boris.username}/messages`, { requestId: randomUUID(), post: id });

    const { post } = (await readChat(boris, anna.username)).body.messages[0];

    expect([post.id, keyOf(post.photo)]).toEqual([id, photos[0]!.smallKey]);
  });

  it('it is not among the Reels', async () => {
    const { id } = await postWithVideo();
    const reel = await savedReel(anna.id);

    const ids = (await boris.get('/api/reels')).body.posts.map((post: { id: string }) => post.id);

    expect([ids.includes(reel.id), ids.includes(id)]).toEqual([true, false]);
  });
});

describe('[029-AC17] a video that did not get into a post is deleted', () => {
  function put(...keys: string[]) {
    for (const key of keys) storage.files.set(key, { body: clip, type: 'video/mp4', cacheControl: '' });
  }

  it('after 6 hours, with its cover; that of a post stays, of a deleted one too', async () => {
    const [old] = await waitingPhotos(anna.id, 1, { createdAt: hoursAgo(6.1) });
    const [fresh] = await waitingPhotos(anna.id, 1, { createdAt: hoursAgo(5.9) });
    const [oldVideo, freshVideo] = [await videoOf(old!.id, { ready: false }), await videoOf(fresh!.id)];
    const deleted = await postWithVideo();
    await prisma.photo.updateMany({ where: { postId: deleted.id }, data: { createdAt: hoursAgo(48) } });
    await anna.delete(`/api/posts/${deleted.id}`);
    put(old!.fileKey, old!.smallKey, oldVideo.fileKey, fresh!.fileKey, freshVideo.fileKey, deleted.video.fileKey);

    await deleteUnusedPhotos();

    expect([...storage.files.keys()].sort()).toEqual([fresh!.fileKey, freshVideo.fileKey, deleted.video.fileKey].sort());
    expect([await prisma.photo.count({ where: { id: old!.id } }), await findVideo(old!.id)]).toEqual([0, null]);
    expect(await findVideo(deleted.photos[0]!.id)).toEqual(deleted.video);
  });

  it('it waits for the next time when the storage is down', async () => {
    const [old] = await waitingPhotos(anna.id, 1, { createdAt: hoursAgo(6.1) });
    const { fileKey } = await videoOf(old!.id);
    put(old!.fileKey, old!.smallKey, fileKey);
    storage.refuses = true;
    await expect(deleteUnusedPhotos()).rejects.toThrow();
    expect(await findVideo(old!.id)).not.toBeNull();

    storage.refuses = false;
    await deleteUnusedPhotos();

    expect([storage.files.size, await findVideo(old!.id)]).toEqual([0, null]);
  });
});

describe('[029-AC18] who may have a link to the video', () => {
  it('nobody but followers of a private account, and nobody after the post is deleted', async () => {
    const { id, video } = await postWithVideo();
    const follower = await newPerson(app);
    await follow(follower.id, [anna]);
    await makePrivate(anna.id);
    const answers = async (person: typeof anna) =>
      JSON.stringify([(await person.get(`/api/posts/${id}`)).body, (await person.get('/api/feed')).body]);

    expect([await answers(boris), await answers(follower)].map((text) => text.includes(video.fileKey))).toEqual([false, true]);

    await anna.delete(`/api/posts/${id}`);
    expect([await answers(follower), await answers(anna)].map((text) => text.includes(video.fileKey))).toEqual([false, false]);
    expect(await findVideo(video.photoId)).toEqual(video);
  });
});
