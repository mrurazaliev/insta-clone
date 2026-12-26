import { randomUUID } from 'node:crypto';
import { beforeEach, expect, it, vi } from 'vitest';
import { startStorage } from './storage.js';

await startStorage();
const { createApp } = await import('../src/app.js');
const { prisma } = await import('../src/prisma.js');
const { newPerson } = await import('./posts.js');
const { deleteStories, follow, savedStory, watch } = await import('./stories.js');

// every account signs up from its own address
vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();

type Person = Awaited<ReturnType<typeof newPerson>>;
let anna: Person;
let boris: Person; // has an avatar
let vera: Person;
let avatarKey: string;

beforeEach(async () => {
  await deleteStories();
  [anna, boris, vera] = await Promise.all([newPerson(app), newPerson(app), newPerson(app)]);
  await follow(anna.id, [boris, vera]);
  avatarKey = randomUUID();
  await prisma.account.update({ where: { id: boris.id }, data: { avatarKey } });
});

// A signed link that ends in 15 minutes. The key itself stands nowhere else in the answer.
function expectOnlyLink(body: unknown, link: string) {
  const url = new URL(link);
  expect([url.pathname, url.searchParams.get('X-Amz-Expires')]).toEqual([`/files/${avatarKey}`, '900']);
  expect(url.searchParams.has('X-Amz-Signature')).toBe(true);
  expect(JSON.stringify(body).split(avatarKey)).toHaveLength(2);
  expect(JSON.stringify(body)).not.toMatch(/avatarKey|email/);
}

it('[022-AC7] the row gives links to the avatars of the authors and to one\'s own', async () => {
  await savedStory(boris.id);
  await savedStory(vera.id);

  const { body } = await anna.get('/api/tray');
  expect([body.ownAvatar, body.authors]).toEqual([null, [{ username: vera.username, avatar: null }, { username: boris.username, avatar: expect.any(String) }]]);
  expectOnlyLink(body, body.authors[1].avatar);

  const own = (await boris.get('/api/tray')).body;
  expectOnlyLink(own, own.ownAvatar);
});

it('[022-AC7] the Stories of an author come with their avatar', async () => {
  await savedStory(boris.id);
  await savedStory(vera.id);
  const stories = async (author: Person) => (await anna.get(`/api/stories?author=${author.username}`)).body;

  const body = await stories(boris);
  expectOnlyLink(body, body.authorAvatar);
  expect((await stories(vera)).authorAvatar).toBeNull();
});

it('[022-AC7] comments and a new comment come with the avatar of their author', async () => {
  const { id } = await savedStory(anna.id);
  const write = (person: Person) => person.post(`/api/stories/${id}/comments`, { requestId: randomUUID(), text: 'Hello' });

  const sent = (await write(boris)).body;
  expectOnlyLink(sent, sent.authorAvatar);
  expect((await write(vera)).body.authorAvatar).toBeNull();

  const { body } = await anna.get(`/api/stories/${id}/comments`);
  expect(body.comments[0].authorAvatar).toBeNull();
  expectOnlyLink(body, body.comments[1].authorAvatar);
});

it('[022-AC7] the list of viewers has their avatars', async () => {
  const { id } = await savedStory(anna.id);
  await watch(id, boris.id);
  await watch(id, vera.id);

  const { body } = await anna.get(`/api/stories/${id}/viewers`);
  const avatarOf = (person: Person) => body.viewers.find(({ username }: { username: string }) => username === person.username).avatar;
  expectOnlyLink(body, avatarOf(boris));
  expect(avatarOf(vera)).toBeNull();
});
