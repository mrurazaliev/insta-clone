import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { startStorage } from './storage.js';

const storage = await startStorage();
const { createApp } = await import('../src/app.js');
const { prisma } = await import('../src/prisma.js');
const { newPerson, savedPost, waitingPhotos } = await import('./posts.js');

// every account signs up from its own address
vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();

let anna: Awaited<ReturnType<typeof newPerson>>;
let boris: typeof anna;

beforeEach(async () => {
  anna = await newPerson(app);
  boris = await newPerson(app);
});

describe('[005-AC67] a post has only what the page shows', () => {
  it('for another person', async () => {
    const { id, createdAt, photos } = await savedPost(anna.id, { shape: 'portrait', caption: 'Hello' });
    const [second] = await waitingPhotos(anna.id, 1, { postId: id, position: 1 });

    const res = await boris.get(`/api/posts/${id}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      id,
      author: anna.username,
      authorAvatar: null,
      own: false,
      likes: 0,
      liked: false,
      comments: 0,
      reposts: 0,
      reposted: false,
      saved: false,
      isEdited: false,
      isAi: false,
      alts: ['', ''],
      shape: 'portrait',
      caption: 'Hello',
      createdAt: createdAt.toISOString(),
      photos: [expect.stringContaining(photos[0]!.fileKey), expect.stringContaining(second!.fileKey)],
      videos: [null, null],
      video: null,
    });
  });

  it('the feed has the same fields, and the author sees that the post is their own', async () => {
    const { id } = await savedPost(anna.id);

    const page = (await anna.get(`/api/posts/${id}`)).body;
    const inFeed = (await anna.get('/api/feed')).body.posts[0];

    expect(page.own).toBe(true);
    expect({ ...inFeed, photos: [] }).toEqual({ ...page, photos: [], repostedBy: null });
  });

  it('[004-AC19] with the avatar of the author, on the page and in the feed', async () => {
    const avatarKey = randomUUID();
    await prisma.account.update({ where: { id: anna.id }, data: { avatarKey } });
    const { id } = await savedPost(anna.id);

    const page = (await boris.get(`/api/posts/${id}`)).body;
    const inFeed = (await anna.get('/api/feed')).body.posts[0];

    for (const post of [page, inFeed]) {
      expect(post.authorAvatar).toContain(avatarKey);
      expect(new URL(post.authorAvatar).searchParams.get('X-Amz-Expires')).toBe('900');
    }
  });

  it('a link to a photo works for 15 minutes and opens the photo', async () => {
    const { id, photos } = await savedPost(anna.id);
    storage.files.set(photos[0]!.fileKey, { body: Buffer.from('a photo'), type: 'image/jpeg', cacheControl: '' });

    const [link] = (await boris.get(`/api/posts/${id}`)).body.photos;

    expect(new URL(link).searchParams.get('X-Amz-Expires')).toBe('900');
    expect(await (await fetch(link)).text()).toBe('a photo');
  });
});

it('[005-AC54] a post that is not there, was deleted or has a wrong address is answered the same', async () => {
  const deleted = await savedPost(anna.id, { deletedAt: new Date() });

  const answers = [];
  for (const id of [randomUUID(), deleted.id, 'anything', '%00']) {
    const res = await boris.get(`/api/posts/${id}`);
    answers.push([res.status, res.body]);
  }

  expect(answers).toEqual(Array(4).fill([404, { code: 'not_found', message: expect.any(String) }]));
  expect(new Set(answers.map((answer) => JSON.stringify(answer))).size).toBe(1);
});

it('[005-AC66] a guest gets no post', async () => {
  const { id } = await savedPost(anna.id);

  const res = await request(app).get(`/api/posts/${id}`);

  expect([res.status, res.body]).toEqual([401, { code: 'login_required', message: expect.any(String) }]);
});
