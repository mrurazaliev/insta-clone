import { randomUUID } from 'node:crypto';
import { beforeEach, expect, it, vi } from 'vitest';
import { startStorage } from './storage.js';

await startStorage();
const { createApp } = await import('../src/app.js');
const { prisma } = await import('../src/prisma.js');
const { newPerson, savedPost } = await import('./posts.js');
const { send } = await import('./chats.js');
const { follow, savedStory, waitingFile } = await import('./stories.js');
const { makePrivate } = await import('./strangers.js');

// every account signs up from its own address
vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();

type Person = Awaited<ReturnType<typeof newPerson>>;
type Row = { kind: string; username: string; follow?: object };
let anna: Person;
let boris: Person;
let vera: Person;

beforeEach(async () => {
  [anna, boris, vera] = await Promise.all([newPerson(app), newPerson(app), newPerson(app)]);
});

const ask = (filter = '', after = '') =>
  anna.get(`/api/notifications?${new URLSearchParams({ ...(filter && { filter }), ...(after && { after }) })}`);
const rows = async (filter = '') => ((await ask(filter)).body.notifications as Row[]).map(({ kind, username }) => [kind, username]);
const comment = (author: Person, postId: string, parentId?: string) =>
  prisma.postComment.create({ data: { postId, authorId: author.id, requestId: randomUUID(), text: 'Nice', parentId } });
const mention = async (author: Person, { username }: Person) => {
  const { id: file } = await waitingFile(author.id);
  return author.post('/api/stories', { requestId: randomUUID(), file, color: '#102030', mentions: [{ username, x: 50, y: 50 }] });
};

it('[034-AC2] each filter gives only its own, from the newest', async () => {
  const post = await savedPost(anna.id);
  const story = await savedStory(anna.id);
  await follow(anna.id, [vera]);
  await boris.put(`/api/posts/${post.id}/like`);
  await boris.put(`/api/profiles/${anna.username}/follow`);
  const { id } = await comment(anna, post.id);
  await comment(boris, post.id);
  await comment(vera, post.id, id);
  await prisma.storyComment.create({ data: { storyId: story.id, authorId: boris.id, requestId: randomUUID(), text: 'Wow' } });
  await mention(vera, anna);

  expect(await rows('comments')).toEqual([['storyComment', boris.username], ['answer', vera.username], ['postComment', boris.username]]);
  expect(await rows('follows')).toEqual([['follow', boris.username]]);
  expect(await rows('mentions')).toEqual([['mention', vera.username]]);
  expect(await rows('following')).toEqual([['mention', vera.username], ['answer', vera.username]]);
  expect(await rows()).toHaveLength(6);
});

it('[034-AC2] a filter comes in parts too, and an unknown one is refused', async () => {
  const post = await savedPost(anna.id);
  for (let i = 0; i < 21; i++) {
    await comment(boris, post.id);
    if (i === 10) await boris.put(`/api/posts/${post.id}/like`);
  }
  const first = (await ask('comments')).body;
  const second = (await ask('comments', first.next)).body;
  expect([first.notifications.length, second.notifications.length, second.next]).toEqual([20, 1, null]);
  expect(new Set([...first.notifications, ...second.notifications].map(({ key }: { key: string }) => key)).size).toBe(21);
  for (const wrong of ['verified', 'Comments', "' OR 1=1"]) expect((await ask(wrong)).status).toBe(400);
});

it('[034-AC5] the row of a follower says how I follow them', async () => {
  const state = async () => ((await ask('follows')).body.notifications as Row[]).map(({ follow: mine }) => mine);
  await boris.put(`/api/profiles/${anna.username}/follow`);
  expect(await state()).toEqual([{ followed: false, requested: false, isPrivate: false }]);
  await makePrivate(boris.id);
  await anna.put(`/api/profiles/${boris.username}/follow`);
  expect(await state()).toEqual([{ followed: false, requested: true, isPrivate: true }]);
  await boris.put(`/api/follow-requests/${anna.username}`);
  expect(await state()).toEqual([{ followed: true, requested: false, isPrivate: true }]);
});

it('[034-AC6] a mention counts as new; as a request to write it is only the request', async () => {
  const number = async () => (await anna.get('/api/chats/news')).body.notifications;
  await mention(boris, anna);
  expect([await rows(), await number()]).toEqual([[['mention', boris.username]], 1]);

  await makePrivate(anna.id);
  await mention(vera, anna);
  expect(await rows('mentions')).toEqual([['mention', boris.username]]);
  expect(await rows()).toEqual([['messageRequest', vera.username], ['mention', boris.username]]);
  // answered, it is an ordinary mention
  await send(anna, vera.username);
  expect(await rows('mentions')).toEqual([['mention', vera.username], ['mention', boris.username]]);
});
