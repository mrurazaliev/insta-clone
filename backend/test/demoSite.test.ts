import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { people, password } from '../demo/people.js';
import { login, newAccount, register } from './helpers.js';
import { startStorage } from './storage.js';

const storage = await startStorage();
const { createApp } = await import('../src/app.js');
const { prisma } = await import('../src/prisma.js');
const { findProfile } = await import('../src/services/profile.service.js');
const { readFeed } = await import('../src/services/post.service.js');
const { addDemoData } = await import('../demo/demo.js');

vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();

const patience = 120_000;
const day = 24 * 60 * 60_000;
const usernames = people.map(({ username }) => username);
const demoPeople = { username: { in: usernames } };

// The database is shared with other tests, so nobody stays there.
async function removePeople() {
  const story = { author: demoPeople };
  await prisma.storyComment.deleteMany({ where: { story } });
  await prisma.storyView.deleteMany({ where: { story } });
  await prisma.storyMention.deleteMany({ where: { story } });
  await prisma.storyFile.deleteMany({ where: { owner: demoPeople } });
  await prisma.story.deleteMany({ where: story });
  await prisma.photo.deleteMany({ where: { owner: demoPeople } });
  await prisma.post.deleteMany({ where: { author: demoPeople } });
  await prisma.account.deleteMany({ where: demoPeople });
  storage.files.clear();
}

const readPosts = () =>
  prisma.post.findMany({ where: { author: demoPeople }, select: { id: true, shape: true, caption: true, createdAt: true, photos: { select: { ready: true } } } });

// everything the script has added, to compare two runs
const readAll = async () => ({
  accounts: await prisma.account.findMany({ where: demoPeople, orderBy: { id: 'asc' } }),
  follows: await prisma.follow.count({ where: { follower: demoPeople } }),
  posts: (await readPosts()).sort((a, b) => a.id.localeCompare(b.id)),
  files: storage.files.size,
});

beforeAll(removePeople);
afterAll(removePeople);

describe('after one run', () => {
  beforeAll(addDemoData, patience);
  afterAll(removePeople);

  it('[019-AC1] there are 12 people with a name, a bio, an avatar and different numbers of followers', async () => {
    const profiles = await Promise.all(usernames.map((username) => findProfile(username, '')));

    expect(profiles).toHaveLength(12);
    for (const { name, bio, avatar } of profiles) expect([name, bio, avatar]).toEqual([expect.stringMatching(/./), expect.stringMatching(/./), expect.any(String)]);
    expect(new Set(profiles.map(({ followers }) => followers)).size).toBeGreaterThan(4);
  });

  it('[019-AC2] there are 31 posts of all shapes, in two languages, from the last six weeks', async () => {
    const posts = await readPosts();
    const ages = posts.map(({ createdAt }) => (Date.now() - createdAt.getTime()) / day);

    expect(posts).toHaveLength(31);
    expect(posts.every(({ photos }) => photos.length === 1 && photos[0]!.ready)).toBe(true);
    expect(new Set(posts.map(({ shape }) => shape)).size).toBe(3);
    expect(posts.some(({ caption }) => /[а-я]/i.test(caption)) && posts.some(({ caption }) => /[a-z]/i.test(caption))).toBe(true);
    expect([Math.min(...ages) >= 1, Math.max(...ages) > 35, Math.max(...ages) < 42]).toEqual([true, true, true]);
  });

  it('[019-AC4] whoever logs in sees the people they follow and themselves first', async () => {
    for (const { username, follows, posts } of people) {
      const { id } = await prisma.account.findUniqueOrThrow({ where: { username } });
      const near = people.filter((person) => follows.includes(person.username)).flatMap((person) => person.posts).length + posts.length;
      const feed = await readFeed(id, undefined);
      const first = feed.posts.slice(0, near).map(({ author }) => author);

      expect(first.length).toBeGreaterThan(3);
      expect(first.every((author) => author === username || follows.includes(author))).toBe(true);
      expect((await login(app, username, password)).status).toBe(200);
    }
  });

  it('[019-AC5] a second run adds nothing', async () => {
    const before = await readAll();
    await addDemoData();
    expect(await readAll()).toEqual(before);
  }, patience);
});

it('[019-AC7] a run after an interrupted one adds what is missing', async () => {
  const broken = addDemoData().catch((err: Error) => err);
  // the avatars and a part of the posts
  await vi.waitFor(() => expect(storage.files.size).toBeGreaterThan(20), { timeout: patience, interval: 20 });
  storage.refuses = true;
  expect(await broken).toBeInstanceOf(Error);
  storage.refuses = false;
  const half = await readAll();
  expect(half.posts.length).toBeLessThan(31);

  await addDemoData();

  const { accounts, posts } = await readAll();
  expect([accounts.length, posts.length]).toEqual([12, 31]);
  expect(posts.every(({ createdAt }) => createdAt.getTime() < Date.now() - day + patience)).toBe(true);
  await removePeople();
}, patience);

it('[019-AC8] a taken name stops the run before anything is added', async () => {
  const taken = usernames.at(-1)!;
  await register(app, newAccount({ username: taken }));

  await expect(addDemoData()).rejects.toThrow(taken);

  expect(await prisma.account.count({ where: demoPeople })).toBe(1);
  expect(storage.files.size).toBe(0);
  await removePeople();
}, patience);
