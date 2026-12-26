import { afterAll, beforeAll, describe, expect, it, onTestFinished, vi } from 'vitest';
import { people, password } from '../demo/people.js';
import { login, newAccount, register } from './helpers.js';
import { startStorage } from './storage.js';

const storage = await startStorage();
const { createApp } = await import('../src/app.js');
const { prisma } = await import('../src/prisma.js');
const { findProfile } = await import('../src/services/profile.service.js');
const { readFeed } = await import('../src/services/post.service.js');
const { readTray } = await import('../src/services/story.service.js');
const { addDemoData } = await import('../demo/demo.js');

vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();

const patience = 120_000;
// not the one of the script, like on the published site
const ownPassword = 'made by Render';
const day = 24 * 60 * 60_000;
const usernames = people.map(({ username }) => username);
const demoPeople = { username: { in: usernames } };

// The database is shared with other tests, so nobody stays there.
async function removePeople() {
  const story = { author: demoPeople };
  // a mention in a Story starts a chat
  const chat = { OR: [{ first: demoPeople }, { second: demoPeople }] };
  await prisma.message.deleteMany({ where: { chat } });
  await prisma.chatMember.deleteMany({ where: { chat } });
  await prisma.chat.deleteMany({ where: chat });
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

const readAllStories = () =>
  prisma.story.findMany({
    where: { author: demoPeople, deletedAt: null },
    select: {
      id: true,
      createdAt: true,
      files: { select: { kind: true, isCover: true, ready: true } },
      mentions: { select: { accountId: true } },
      views: { select: { viewerId: true, likedAt: true } },
      comments: { select: { id: true } },
    },
    orderBy: { id: 'asc' },
  });

// everything the script has added, to compare two runs
const readAll = async () => ({
  accounts: await prisma.account.findMany({ where: demoPeople, orderBy: { id: 'asc' } }),
  follows: await prisma.follow.count({ where: { follower: demoPeople } }),
  posts: (await readPosts()).sort((a, b) => a.id.localeCompare(b.id)),
  stories: await readAllStories(),
  files: storage.files.size,
});

beforeAll(removePeople);
afterAll(removePeople);

describe('after one run', () => {
  beforeAll(() => addDemoData(ownPassword), patience);
  afterAll(removePeople);

  it('[020-AC1] there are 12 people with a name, a bio, an avatar and different numbers of followers', async () => {
    const profiles = await Promise.all(usernames.map((username) => findProfile(username, '')));

    expect(profiles).toHaveLength(12);
    for (const { name, bio, avatar } of profiles) expect([name, bio, avatar]).toEqual([expect.stringMatching(/./), expect.stringMatching(/./), expect.any(String)]);
    expect(new Set(profiles.map(({ followers }) => followers)).size).toBeGreaterThan(4);
  });

  it('[020-AC2] there are 31 posts of all shapes, in two languages, from the last six weeks', async () => {
    const posts = await readPosts();
    const ages = posts.map(({ createdAt }) => (Date.now() - createdAt.getTime()) / day);

    expect(posts).toHaveLength(31);
    expect(posts.every(({ photos }) => photos.length === 1 && photos[0]!.ready)).toBe(true);
    expect(new Set(posts.map(({ shape }) => shape)).size).toBe(3);
    expect(posts.some(({ caption }) => /[а-я]/i.test(caption)) && posts.some(({ caption }) => /[a-z]/i.test(caption))).toBe(true);
    expect([Math.min(...ages) >= 1, Math.max(...ages) > 35, Math.max(...ages) < 42]).toEqual([true, true, true]);
  });

  it('[020-AC4] whoever logs in sees the people they follow and themselves first, two before each stranger', async () => {
    for (const { username, follows, posts } of people) {
      const { id } = await prisma.account.findUniqueOrThrow({ where: { username } });
      const near = people.filter((person) => follows.includes(person.username)).flatMap((person) => person.posts).length + posts.length;
      const feed = await readFeed(id, undefined);
      // the order of R-068 since 032, while there are posts of the followed
      const isNear = feed.posts.slice(0, Math.floor(near / 2) * 3).map(({ author }) => author === username || follows.includes(author));

      expect(isNear.length).toBeGreaterThan(3);
      expect(isNear).toEqual(isNear.map((_, i) => i % 3 !== 2));
      expect((await login(app, username, ownPassword)).status).toBe(200);
    }
  });

  it('[020-AC11] the password of the script opens no account of the published site', async () => {
    expect((await login(app, usernames[0]!, password)).status).toBe(401);
  });

  it('[010-AC1] [020-AC4] whoever logs in has people in the row of Stories', async () => {
    for (const { username } of people) {
      const { id } = await prisma.account.findUniqueOrThrow({ where: { username } });
      expect((await readTray(id, undefined)).authors, username).not.toEqual([]);
    }
  });

  it('[020-AC3] there are Stories with a mention, views, likes and comments', async () => {
    const stories = await readAllStories();

    expect(stories).toHaveLength(12);
    expect(stories.every(({ files }) => files.length > 0 && files.every(({ ready }) => ready))).toBe(true);
    expect(stories.some(({ mentions }) => mentions.length > 0)).toBe(true);
    expect(stories.some(({ comments }) => comments.length > 0)).toBe(true);
    const views = stories.flatMap((story) => story.views);
    expect([views.some(({ likedAt }) => likedAt), views.some(({ likedAt }) => !likedAt)]).toEqual([true, true]);
  });

  it('[020-AC3] one Story is a video with its first picture', async () => {
    const videos = (await readAllStories()).filter(({ files }) => files.some(({ kind }) => kind === 'video'));

    expect(videos.map(({ files }) => files.map(({ kind, isCover }) => [kind, isCover]).sort())).toEqual([
      [
        ['photo', true],
        ['video', false],
      ],
    ]);
  });

  it('[020-AC5] a second run adds nothing', async () => {
    const before = await readAll();
    await addDemoData(ownPassword);
    expect(await readAll()).toEqual(before);
  }, patience);

  it('[020-AC6] a day later a run adds fresh Stories, the old ones stay for the archive', async () => {
    const old = await readAllStories();
    expect(old).toHaveLength(12);
    await prisma.story.updateMany({ where: { author: demoPeople }, data: { createdAt: new Date(Date.now() - day - 1000) } });

    await addDemoData(ownPassword);

    const fresh = (await readAllStories()).filter(({ id }) => !old.some((story) => story.id === id));
    const shape = (stories: typeof old) => stories.map(({ files, mentions, views, comments }) => [files.length, mentions.length, views.length, comments.length].join()).sort();
    expect(shape(fresh)).toEqual(shape(old));
    expect(await prisma.post.count({ where: { author: demoPeople } })).toBe(31);
  }, patience);
});

it('[020-AC7] a run after an interrupted one adds what is missing', async () => {
  onTestFinished(removePeople);
  const broken = addDemoData(ownPassword).catch((err: Error) => err);
  // the avatars and a part of the posts
  await vi.waitFor(() => expect(storage.files.size).toBeGreaterThan(20), { timeout: patience, interval: 20 });
  storage.refuses = true;
  expect(await broken).toBeInstanceOf(Error);
  storage.refuses = false;
  const half = await readAll();
  expect(half.posts.length).toBeLessThan(31);

  await addDemoData(ownPassword);

  const { accounts, posts, stories } = await readAll();
  expect([accounts.length, posts.length, stories.length]).toEqual([12, 31, 12]);
  expect(posts.every(({ createdAt }) => createdAt.getTime() < Date.now() - day + patience)).toBe(true);
}, patience);

it('[020-AC8] a taken name stops the run before anything is added', async () => {
  onTestFinished(removePeople);
  const taken = usernames.at(-1)!;
  await register(app, newAccount({ username: taken }));

  await expect(addDemoData(ownPassword)).rejects.toThrow(taken);

  expect(await prisma.account.count({ where: demoPeople })).toBe(1);
  expect(storage.files.size).toBe(0);
}, patience);
