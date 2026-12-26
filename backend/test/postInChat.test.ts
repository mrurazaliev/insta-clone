import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Person } from './posts.js';
import { startStorage } from './storage.js';

await startStorage();
const { createApp } = await import('../src/app.js');
const { prisma } = await import('../src/prisma.js');
const { newPerson, savedPost } = await import('./posts.js');
const { savedReel } = await import('./reels.js');
const { chatOf, readChat } = await import('./chats.js');

// every account signs up from its own address
vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();

let anna: Person;
let boris: Person;

beforeEach(async () => {
  [anna, boris] = await Promise.all([newPerson(app), newPerson(app)]);
});

const sendPost = (post: unknown, requestId = randomUUID(), more = {}) =>
  anna.post(`/api/chats/with/${boris.username}/messages`, { requestId, post, ...more });
const remove = (id: string) => prisma.post.update({ where: { id }, data: { deletedAt: new Date() } });
const seenBy = async (person: Person, other: Person) => (await readChat(person, other.username)).body.messages[0];

describe('a post in a chat', () => {
  it('[009-AC52] [009-AC53] the first photo, the author and the beginning of the caption', async () => {
    const vera = await newPerson(app);
    const post = await savedPost(vera.id, { caption: '👍'.repeat(150) });

    const res = await sendPost(post.id);

    expect([res.status, res.body.kind, res.body.text]).toEqual([201, 'post', null]);
    const { post: shown } = await seenBy(boris, anna);
    expect(shown).toEqual({ id: post.id, author: vera.username, caption: '👍'.repeat(100), photo: expect.any(String) });
    expect(shown.photo).toContain(post.photos[0]!.smallKey);
  });

  it('[009-AC52] [009-AC53] a post with a text is one message, the text stays when the post is gone', async () => {
    const post = await savedPost(boris.id);
    expect((await sendPost(post.id, randomUUID(), { text: 'look' })).body).toMatchObject({ kind: 'post', text: 'look', post: { id: post.id } });
    await remove(post.id);
    expect(await seenBy(boris, anna)).toMatchObject({ text: 'look', post: null });
  });

  it('[009-AC53] a post without a photo is shown without it', async () => {
    const post = await savedPost(boris.id);
    await prisma.photo.deleteMany({ where: { postId: post.id } });
    await sendPost(post.id);
    expect((await seenBy(boris, anna)).post).toEqual({ id: post.id, author: boris.username, caption: 'a caption', photo: null });
  });

  it('[009-AC53] a Reel is shown with its cover', async () => {
    const reel = await savedReel(boris.id);
    await sendPost(reel.id);
    const cover = await prisma.reelFile.findFirstOrThrow({ where: { postId: reel.id, kind: 'photo' } });
    expect((await seenBy(boris, anna)).post.photo).toContain(cover.smallKey);
  });

  it('[009-AC54] nothing of a deleted post is given', async () => {
    const post = await savedPost(boris.id);
    await sendPost(post.id);
    await remove(post.id);
    for (const [person, other] of [[anna, boris], [boris, anna]] as const) {
      expect(await seenBy(person, other)).toMatchObject({ kind: 'post', text: null, post: null });
    }
  });

  it('[009-AC55] a post that is gone is not sent, a repeated request makes no second message', async () => {
    const post = await savedPost(boris.id);
    const requestId = randomUUID();
    expect([(await sendPost(post.id, requestId)).status, (await sendPost(post.id, requestId)).status]).toEqual([201, 200]);
    await remove(post.id);

    for (const id of [post.id, randomUUID()]) {
      const refused = await sendPost(id);
      expect([refused.status, refused.body.code]).toEqual([409, 'attachment_gone']);
    }
    expect((await sendPost('x')).status).toBe(400);
    expect((await sendPost(post.id, randomUUID(), { photo: randomUUID() })).status).toBe(400);
    expect((await chatOf(anna, boris))?.messages).toHaveLength(1);
  });
});
