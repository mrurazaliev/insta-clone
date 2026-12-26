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
const { listChats, markRead } = await import('../src/services/chat.service.js');
const { removeMessage } = await import('../src/services/message.service.js');
const { readReposts } = await import('../src/services/repost.service.js');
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
  await prisma.reaction.deleteMany({ where: { message: { chat } } });
  await prisma.message.deleteMany({ where: { chat } });
  await prisma.chatMember.deleteMany({ where: { chat } });
  await prisma.chat.deleteMany({ where: chat });
  await prisma.storyComment.deleteMany({ where: { story } });
  await prisma.storyView.deleteMany({ where: { story } });
  await prisma.storyMention.deleteMany({ where: { story } });
  await prisma.storyFile.deleteMany({ where: { owner: demoPeople } });
  await prisma.story.deleteMany({ where: story });
  await prisma.reelFile.deleteMany({ where: { owner: demoPeople } });
  await prisma.photo.deleteMany({ where: { owner: demoPeople } });
  await prisma.post.deleteMany({ where: { author: demoPeople } });
  await prisma.account.deleteMany({ where: demoPeople });
  storage.files.clear();
}

const readPosts = () =>
  prisma.post.findMany({ where: { author: demoPeople, kind: 'photo' }, select: { id: true, shape: true, caption: true, createdAt: true, photos: { select: { ready: true } } } });

const readReels = () =>
  prisma.post.findMany({
    where: { author: demoPeople, kind: 'video' },
    select: { authorId: true, caption: true, createdAt: true, reelFiles: { select: { kind: true, ready: true } } },
    orderBy: { id: 'asc' },
  });

// likes, comments and reposts, each with the post it belongs to
const readLife = async () => {
  const post = { select: { id: true, kind: true, caption: true, createdAt: true } };
  return {
    likes: await prisma.postLike.findMany({ where: { account: demoPeople }, include: { post }, orderBy: [{ postId: 'asc' }, { accountId: 'asc' }] }),
    comments: await prisma.postComment.findMany({ where: { author: demoPeople }, include: { post, parent: true, likes: true }, orderBy: { id: 'asc' } }),
    reposts: await prisma.repost.findMany({ where: { account: demoPeople }, include: { post }, orderBy: [{ postId: 'asc' }, { accountId: 'asc' }] }),
  };
};

// Without the messages about mentions: they come with every fresh Story.
const readMessages = () =>
  prisma.message.findMany({
    where: { author: demoPeople, kind: { in: ['text', 'post'] } },
    include: { reactions: true, post: { select: { kind: true, createdAt: true } } },
    orderBy: [{ chatId: 'asc' }, { number: 'asc' }],
  });

const readAllStories = () =>
  prisma.story.findMany({
    where: { author: demoPeople, deletedAt: null },
    select: {
      id: true,
      createdAt: true,
      authorId: true,
      post: { select: { authorId: true } },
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
  reels: await readReels(),
  life: await readLife(),
  messages: await readMessages(),
  members: await prisma.chatMember.findMany({ where: { account: demoPeople }, orderBy: [{ chatId: 'asc' }, { accountId: 'asc' }] }),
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
    for (const { username, follows, posts, reels } of people) {
      const { id } = await prisma.account.findUniqueOrThrow({ where: { username } });
      const near = people.filter((person) => follows.includes(person.username)).flatMap((person) => [...person.posts, ...person.reels]).length + posts.length + reels.length;
      const feed = await readFeed(id, undefined);
      // the order of R-068 since 032, while there are posts of the followed; what they have reposted stands among theirs (014)
      const isNear = feed.posts.slice(0, Math.floor(near / 2) * 3).map(({ author, repostedBy }) => author === username || follows.includes(repostedBy?.username ?? author));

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

    expect(stories).toHaveLength(13);
    expect(stories.every(({ files, post }) => (post ? files.length === 0 : files.length > 0) && files.every(({ ready }) => ready))).toBe(true);
    expect(stories.some(({ mentions }) => mentions.length > 0)).toBe(true);
    expect(stories.some(({ comments }) => comments.length > 0)).toBe(true);
    const views = stories.flatMap((story) => story.views);
    expect([views.some(({ likedAt }) => likedAt), views.some(({ likedAt }) => !likedAt)]).toEqual([true, true]);
  });

  it('[020-AC19] one Story shows a post of somebody else', async () => {
    const shared = (await readAllStories()).filter(({ post }) => post);

    expect(shared).toHaveLength(1);
    expect(shared[0]!.post!.authorId).not.toBe(shared[0]!.authorId);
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

  it('[020-AC13] there are Reels of different people with a cover, a caption and the author of the video', async () => {
    const reels = await readReels();
    const ages = reels.map(({ createdAt }) => (Date.now() - createdAt.getTime()) / day);

    expect(reels.length).toBeGreaterThan(2);
    expect(reels.length).toBeLessThanOrEqual(6);
    expect(new Set(reels.map(({ authorId }) => authorId)).size).toBe(reels.length);
    for (const { caption, reelFiles } of reels) {
      expect(caption).toMatch(/.\n(Видео|Video): .+, CC/);
      expect(reelFiles.map(({ kind, ready }) => [kind, ready]).sort()).toEqual([['photo', true], ['video', true]]);
    }
    expect([Math.min(...ages) >= 1, Math.max(...ages) < 42]).toEqual([true, true]);
  });

  it('[020-AC14] every post and Reel has likes, most have comments in the language of the caption, some with answers and likes', async () => {
    const { likes, comments } = await readLife();
    const all = await prisma.post.findMany({ where: { author: demoPeople }, select: { id: true } });
    const numbers = all.map(({ id }) => likes.filter(({ postId }) => postId === id).length);
    const isRussian = (text: string) => /[а-я]/i.test(text);

    expect(Math.min(...numbers)).toBeGreaterThan(0);
    expect(new Set(numbers).size).toBeGreaterThan(4);
    expect(new Set(comments.map(({ postId }) => postId)).size).toBeGreaterThan(all.length / 2);
    for (const { text, post } of comments) expect(isRussian(text), text).toBe(isRussian(post.caption.split('\n')[0]!));
    expect(comments.filter(({ parentId }) => parentId).length).toBeGreaterThan(3);
    expect(comments.filter((comment) => comment.likes.length > 0).length).toBeGreaterThan(3);
  });

  it('[020-AC15] everybody has two chats or more, with a post, a Reel, a reaction and an unread message among them', async () => {
    const unread: boolean[] = [];
    for (const { username } of people) {
      const { id } = await prisma.account.findUniqueOrThrow({ where: { username } });
      const { chats } = await listChats(id, undefined, false);
      expect(chats.length, username).toBeGreaterThanOrEqual(2);
      unread.push(...chats.map((chat) => chat.unread));
    }
    const messages = await readMessages();

    expect(new Set(messages.map(({ post }) => post?.kind))).toEqual(new Set([undefined, 'photo', 'video']));
    expect(messages.some(({ reactions }) => reactions.length > 0)).toBe(true);
    expect(new Set(unread)).toEqual(new Set([true, false]));
  });

  it('[020-AC16] a few people have reposts', async () => {
    const counts = await Promise.all(usernames.map(async (username) => (await readReposts('', username, undefined)).posts.length));
    expect(counts.filter((count) => count > 0).length).toBeGreaterThan(2);
  });

  it('[020-AC17] nothing happens before the thing it belongs to, and nothing in the future', async () => {
    const { likes, comments, reposts } = await readLife();
    const messages = await readMessages();
    const pairs = [
      ...[...likes, ...comments, ...reposts].map(({ createdAt, post }) => [post.createdAt, createdAt]),
      ...comments.flatMap(({ createdAt, parent }) => (parent ? [[parent.createdAt, createdAt]] : [])),
      ...comments.flatMap((comment) => comment.likes.map((like) => [comment.createdAt, like.createdAt])),
      ...messages.flatMap(({ createdAt, post }) => (post ? [[post.createdAt, createdAt]] : [])),
      ...messages.flatMap(({ chatId, createdAt }, i) => (messages[i + 1]?.chatId === chatId ? [[createdAt, messages[i + 1]!.createdAt]] : [])),
    ] as [Date, Date][];

    expect(pairs.length).toBeGreaterThan(100);
    for (const [earlier, later] of pairs) expect(later.getTime()).toBeGreaterThan(earlier.getTime());
    // an hour ago at the latest: the time of now would mean that a date was forgotten
    for (const [, later] of pairs) expect(later.getTime()).toBeLessThan(Date.now() - day / 24);
    for (const { lastAt, messages: [last] } of await prisma.chat.findMany({ where: { first: demoPeople }, select: { lastAt: true, messages: { orderBy: { createdAt: 'desc' }, take: 1 } } })) {
      expect(lastAt).toEqual(last!.createdAt);
    }
  });

  it('[020-AC18] a chat that was read stays read after a run, a deleted message stays deleted', async () => {
    const find = async () => {
      for (const { username } of people) {
        const { id } = await prisma.account.findUniqueOrThrow({ where: { username } });
        const chat = (await listChats(id, undefined, false)).chats.find(({ unread }) => unread);
        if (chat) return { id, name: chat.username };
      }
      throw new Error('no unread chat');
    };
    const { id, name } = await find();
    await markRead(id, name, 1_000_000);
    const last = (await readMessages()).at(-1)!;
    await removeMessage(last.authorId, last.id);

    await addDemoData(ownPassword);

    expect((await listChats(id, undefined, false)).chats.find(({ username }) => username === name)!.unread).toBe(false);
    expect((await prisma.message.findUniqueOrThrow({ where: { id: last.id } })).deletedAt).not.toBeNull();
  }, patience);

  it('[020-AC5] [020-AC18] a second run adds nothing', async () => {
    const before = await readAll();
    await addDemoData(ownPassword);
    expect(await readAll()).toEqual(before);
  }, patience);

  it('[020-AC6] a day later a run adds fresh Stories, the old ones stay for the archive', async () => {
    const old = await readAllStories();
    expect(old).toHaveLength(13);
    await prisma.story.updateMany({ where: { author: demoPeople }, data: { createdAt: new Date(Date.now() - day - 1000) } });

    await addDemoData(ownPassword);

    const fresh = (await readAllStories()).filter(({ id }) => !old.some((story) => story.id === id));
    const shape = (stories: typeof old) => stories.map(({ files, mentions, views, comments }) => [files.length, mentions.length, views.length, comments.length].join()).sort();
    expect(shape(fresh)).toEqual(shape(old));
    expect(await readPosts()).toHaveLength(31);
  }, patience);
});

it('[020-AC7] [020-AC18] a run after an interrupted one adds what is missing', async () => {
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

  const { accounts, posts, stories, reels, life, messages } = await readAll();
  expect([accounts.length, posts.length, stories.length]).toEqual([12, 31, 13]);
  expect([reels.length, life.likes.length, life.comments.length, life.reposts.length, messages.length].every((count) => count > 2)).toBe(true);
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
