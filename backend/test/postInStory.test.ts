import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Person } from './posts.js';
import { startStorage } from './storage.js';

await startStorage();
const { createApp } = await import('../src/app.js');
const { prisma } = await import('../src/prisma.js');
const { newPerson, savedPost, videoOf } = await import('./posts.js');
const { savedReel } = await import('./reels.js');
const { follow, waitingFile } = await import('./stories.js');
const { makePrivate } = await import('./strangers.js');

// every account signs up from its own address
vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();

let anna: Person; // writes posts
let boris: Person; // shares them in a Story
let vera: Person; // watches it
let post: Awaited<ReturnType<typeof savedPost>>;

beforeEach(async () => {
  [anna, boris, vera] = await Promise.all([newPerson(app), newPerson(app), newPerson(app)]);
  post = await savedPost(anna.id);
});

const share = (person: Person, id: string, requestId = randomUUID()) => person.post('/api/stories', { requestId, post: id });
const card = (person: Person, id: string) => person.get(`/api/posts/${id}/story-card`);
const links = (person: Person, story: string) => person.get(`/api/stories/${story}/links`);
const storiesOf = (authorId: string) => prisma.story.count({ where: { authorId } });
const openAgain = (id: string) => prisma.account.update({ where: { id }, data: { isPrivate: false } });
const remove = (id: string) => prisma.post.update({ where: { id }, data: { deletedAt: new Date() } });

describe('sharing', () => {
  it('[011-AC1] the card shows the first photo, whose post it is and whether it is a video', async () => {
    const reel = await savedReel(anna.id);
    const withVideo = await savedPost(anna.id);
    await videoOf(withVideo.photos[0]!.id);

    const answers = await Promise.all([post, withVideo, reel].map(({ id }) => card(boris, id)));

    const username = anna.username;
    expect(answers.map(({ body }) => body)).toEqual([
      { id: post.id, username, photo: expect.stringContaining(post.photos[0]!.fileKey), isVideo: false },
      { id: withVideo.id, username, photo: expect.stringContaining(withVideo.photos[0]!.fileKey), isVideo: true },
      { id: reel.id, username, photo: expect.stringContaining(reel.cover.fileKey), isVideo: true },
    ]);
  });

  it('[011-AC2] makes one Story, however often it is repeated', async () => {
    const requestId = randomUUID();

    const first = await share(boris, post.id, requestId);
    const again = await share(boris, post.id, requestId);

    // the link to the picture is signed anew every second
    expect([first.status, again.status, again.body]).toEqual([201, 200, { ...first.body, picture: expect.any(String) }]);
    expect(first.body).toMatchObject({ kind: 'post', mentions: [], liked: false, comments: 0, views: 0 });
    expect(await storiesOf(boris.id)).toBe(1);
  });

  it('[011-AC2] one can share a post of one’s own', async () => {
    expect((await share(anna, post.id)).status).toBe(201);
  });

  it('[011-AC4] a post of a private account is refused to its follower and to its author', async () => {
    await follow(boris.id, [anna]);
    await makePrivate(anna.id);

    for (const person of [boris, anna]) {
      const answers = [await card(person, post.id), await share(person, post.id)];
      expect(answers.map(({ status, body }) => [status, body.code])).toEqual([[403, 'forbidden'], [403, 'forbidden']]);
      expect(await storiesOf(person.id)).toBe(0);
    }
  });

  it('[011-AC5] a post that is deleted, closed to the person or invented is gone', async () => {
    const closed = await savedPost(vera.id);
    await makePrivate(vera.id);
    await remove(post.id);

    for (const id of [post.id, closed.id, randomUUID(), 'x']) {
      const { status, body } = await card(boris, id);
      expect([status, body.code]).toEqual([409, 'attachment_gone']);
    }
    for (const id of [post.id, closed.id, randomUUID()]) {
      const { status, body } = await share(boris, id);
      expect([status, body.code]).toEqual([409, 'attachment_gone']);
    }
    expect(await storiesOf(boris.id)).toBe(0);
  });

  it('[011-AC13] a Story has either a file or a post', async () => {
    const { id: file } = await waitingFile(boris.id);
    const requestId = randomUUID();
    const bodies = [
      { requestId },
      { requestId, post: post.id, file, color: '#102030', mentions: [] },
      { requestId, post: post.id, mentions: [{ username: vera.username, x: 50, y: 50 }] },
    ];

    for (const body of bodies) expect((await boris.post('/api/stories', body)).status).toBe(400);
    expect(await storiesOf(boris.id)).toBe(0);
  });
});

describe('watching', () => {
  let story: string;

  beforeEach(async () => {
    story = (await share(boris, post.id)).body.id;
  });

  it('[011-AC6] the list says that it is a post, the card comes with the links', async () => {
    const list = await vera.get(`/api/stories?author=${boris.username}`);

    expect(list.body.stories).toEqual([expect.objectContaining({ id: story, kind: 'post' })]);
    expect(JSON.stringify(list.body)).not.toContain(post.id);
    expect((await links(vera, story)).body).toEqual({ post: (await card(vera, post.id)).body });
  });

  it('[011-AC8] [011-AC11] a deleted post is gone for everybody, the Story stays', async () => {
    await remove(post.id);

    for (const person of [vera, boris, anna]) {
      const answer = await links(person, story);
      expect([answer.status, answer.body]).toEqual([200, { post: null }]);
    }
    expect((await vera.put(`/api/stories/${story}/view`)).status).toBe(204);
  });

  it('[011-AC8] [011-AC9] [011-AC11] when the account closes, only its author and followers see the post, until it opens again', async () => {
    await follow(vera.id, [anna]);
    await makePrivate(anna.id);

    expect((await links(boris, story)).body).toEqual({ post: null });
    for (const person of [vera, anna]) expect((await links(person, story)).body.post.id).toBe(post.id);

    await openAgain(anna.id);
    expect((await links(boris, story)).body.post.id).toBe(post.id);
  });

  it('[011-AC10] from a chat it opens by the same rules', async () => {
    const message = await vera.post(`/api/chats/with/${boris.username}/messages`, { requestId: randomUUID(), story, text: 'nice' });
    const open = () => boris.get(`/api/messages/${message.body.id}/story`);

    const before = await open();
    await remove(post.id);
    const after = await open();

    expect([before.status, before.body.story.kind, before.body.links.post.id]).toEqual([200, 'post', post.id]);
    expect([after.status, after.body.links]).toEqual([200, { post: null }]);
  });

  it('[011-AC12] deleting the Story leaves the post and its files', async () => {
    expect((await boris.delete(`/api/stories/${story}`)).status).toBe(204);

    expect((await links(vera, story)).status).toBe(404);
    expect((await prisma.story.findUniqueOrThrow({ where: { id: story } })).postId).toBeNull();
    const seen = await vera.get(`/api/posts/${post.id}`);
    expect([seen.status, seen.body.photos]).toEqual([200, [expect.stringContaining(post.photos[0]!.fileKey)]]);
  });
});
