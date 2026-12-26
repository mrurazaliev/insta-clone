import { beforeEach, describe, expect, it, vi } from 'vitest';
import { startStorage } from './storage.js';

await startStorage();
const { createApp } = await import('../src/app.js');
const { prisma } = await import('../src/prisma.js');
const { newPerson, savedPost, videoOf } = await import('./posts.js');
const { savedReel } = await import('./reels.js');
const { follow, savedStory, waitingFile } = await import('./stories.js');
const { changes, readChat } = await import('./chats.js');
const { makePrivate } = await import('./strangers.js');
const { randomUUID } = await import('node:crypto');

// every account signs up from its own address
vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();

type Person = Awaited<ReturnType<typeof newPerson>>;
let owner: Person;
let friend: Person;
let post: Awaited<ReturnType<typeof savedPost>>;
let video: Awaited<ReturnType<typeof videoOf>>;
let reel: Awaited<ReturnType<typeof savedReel>>;
let story: Awaited<ReturnType<typeof savedStory>>;

beforeEach(async () => {
  [owner, friend] = await Promise.all([newPerson(app), newPerson(app)]);
  await follow(friend.id, [owner]);
  // so new that they would stand first in every list
  const createdAt = new Date(Date.now() + 60_000);
  post = await savedPost(owner.id, { createdAt, caption: `secret of ${owner.username}` });
  video = await videoOf(post.photos[0]!.id);
  reel = await savedReel(owner.id, { createdAt, caption: `secret of ${owner.username}` });
  story = await savedStory(owner.id);
  await makePrivate(owner.id);
});

const sendPost = (from: Person, to: Person, id: string) => from.post(`/api/chats/with/${to.username}/messages`, { requestId: randomUUID(), post: id });
const ask = (person: Person) => person.put(`/api/profiles/${owner.username}/follow`);

// a new Story of the owner that mentions a person
const publishWith = async ({ username }: Person) => {
  const { id: file } = await waitingFile(owner.id);
  const story = { requestId: randomUUID(), file, color: '#102030', mentions: [{ username, x: 50, y: 50 }] };
  return (await owner.post('/api/stories', story)).body as { id: string };
};

// What a person has done before does not matter: only an approved follower is not a stranger.
const strangers: [string, (person: Person) => Promise<unknown>][] = [
  ['has never asked', async () => {}],
  ['waits for an answer', ask],
  [
    'was declined',
    async (person) => {
      await ask(person);
      await owner.delete(`/api/follow-requests/${person.username}`);
    },
  ],
  [
    'was a follower and was taken away',
    async (person) => {
      await follow(person.id, [owner]);
      await owner.delete(`/api/followers/${person.username}`);
    },
  ],
];

// every address that can give something of an account
const addresses = () => [
  '/api/feed',
  '/api/explore',
  '/api/reels',
  '/api/tray',
  '/api/recommendations',
  '/api/saved',
  '/api/follow-requests',
  '/api/close-friends',
  '/api/instants',
  '/api/notifications',
  '/api/chats',
  `/api/search?text=${owner.username}`,
  `/api/search/posts?text=${owner.username}`,
  `/api/stories?author=${owner.username}`,
  `/api/stories/${story.id}/links`,
  `/api/stories/${story.id}/comments`,
  `/api/stories/${story.id}/viewers`,
  ...['', '/posts', '/reposts', '/followers', '/following'].map((part) => `/api/profiles/${owner.username}${part}`),
  ...[post.id, reel.id].flatMap((id) => [`/api/posts/${id}`, `/api/posts/${id}/comments`, `/api/posts/${id}/story-card`]),
];

const secrets = () => [
  `secret of ${owner.username}`,
  friend.username,
  post.id,
  reel.id,
  ...post.photos.flatMap(({ fileKey, smallKey }) => [fileKey, smallKey]),
  video.fileKey,
  reel.video.fileKey,
  reel.cover.fileKey,
  reel.cover.smallKey!,
  story.file.fileKey,
];

describe.each(strangers)('[032-AC21] [008-AC13] [008-AC14] [008-AC15] [008-AC16] whoever %s', (_, become) => {
  let stranger: Person;

  beforeEach(async () => {
    stranger = await newPerson(app);
    await become(stranger);
  });

  it('gets nothing of a private account from any address', async () => {
    for (const address of addresses()) {
      const answer = JSON.stringify((await stranger.get(address)).body);
      expect(secrets().filter((secret) => answer.includes(secret)), address).toEqual([]);
    }
  });

  it('gets nothing of a post or a Reel that a follower has sent in a chat', async () => {
    for (const { id } of [post, reel]) {
      const sent = await sendPost(friend, stranger, id);
      expect([sent.status, sent.body.post.id]).toEqual([201, id]);
    }

    const chat = (await readChat(stranger, friend.username)).body;
    const later = (await changes(stranger, friend.username, 0)).body;
    const one = (await stranger.get(`/api/messages/${chat.messages[0].id}`)).body;
    for (const message of [...chat.messages, ...later.messages, one]) expect(message).toMatchObject({ kind: 'post', post: null });
    expect((await readChat(friend, stranger.username)).body.messages[0].post).toMatchObject({ id: post.id });
  });

  it('gets nothing of a post or a Reel that a follower has reposted, and cannot repost it', async () => {
    await follow(stranger.id, [friend]);
    for (const { id } of [post, reel]) {
      expect((await friend.put(`/api/posts/${id}/repost`)).status).toBe(200);
      expect((await stranger.put(`/api/posts/${id}/repost`)).status).toBe(404);
    }

    for (const address of ['/api/feed', `/api/profiles/${friend.username}/reposts`]) {
      expect((await stranger.get(address)).body.posts.map(({ id }: { id: string }) => id), address).not.toEqual(expect.arrayContaining([post.id]));
      expect(JSON.stringify((await stranger.get(address)).body), address).not.toContain(reel.id);
    }
    const seen = (await owner.get(`/api/profiles/${friend.username}/reposts`)).body.posts;
    expect(seen.map(({ id }: { id: string }) => id)).toEqual([reel.id, post.id]);
  });

  it('cannot save them, and gets nothing of what was saved while it was open', async () => {
    await prisma.savedPost.createMany({ data: [post, reel].map(({ id }) => ({ postId: id, accountId: stranger.id })) });
    for (const { id } of [post, reel]) expect((await stranger.put(`/api/posts/${id}/save`)).status).toBe(404);
    expect((await stranger.get('/api/saved')).body).toEqual({ posts: [], next: null });
  });

  it('cannot send them to anybody', async () => {
    for (const { id } of [post, reel]) {
      const { status, body } = await sendPost(stranger, friend, id);
      expect([status, body.code]).toEqual([409, 'attachment_gone']);
    }
    expect(await prisma.message.count({ where: { authorId: stranger.id } })).toBe(0);
  });

  it('[009-AC59] gets no message about a Story that mentions them, and cannot write about it', async () => {
    const { id } = await publishWith(stranger);
    expect((await readChat(stranger, owner.username)).body.messages).toEqual([]);

    const about = await stranger.post(`/api/chats/with/${owner.username}/messages`, { requestId: randomUUID(), story: id, text: 'nice' });
    expect([about.status, about.body.code]).toEqual([409, 'attachment_gone']);
  });
});

it('[008-AC17] a follower gets the post, the Reel and the Story', async () => {
  const all = JSON.stringify(await Promise.all(addresses().map(async (address) => (await friend.get(address)).body)));

  for (const secret of [post.photos[0]!.fileKey, reel.video.fileKey, reel.cover.smallKey!, story.file.fileKey]) expect(all).toContain(secret);
});

it('[009-AC59] [009-AC62] a mentioned follower gets the message, and loses the Story together with the subscription', async () => {
  await publishWith(friend);
  const read = async () => (await readChat(friend, owner.username)).body.messages[0];
  const message = await read();
  expect(message).toMatchObject({ kind: 'mention', story: { author: owner.username } });

  await owner.delete(`/api/followers/${friend.username}`);

  expect(await read()).toMatchObject({ kind: 'mention', story: null });
  expect((await friend.get(`/api/messages/${message.id}/story`)).body.code).toBe('not_found');
});
