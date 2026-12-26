import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { startStorage } from './storage.js';

await startStorage();
const { createApp } = await import('../src/app.js');
const { prisma } = await import('../src/prisma.js');
const { newPerson, savedPost } = await import('./posts.js');
const { follow } = await import('./stories.js');
const { expectNothing, makePrivate } = await import('./strangers.js');

// every account signs up from its own address
vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();

type Person = Awaited<ReturnType<typeof newPerson>>;
let owner: Person;
let friend: Person;
let stranger: Person;
// has asked and waits
let waiting: Person;
let post: Awaited<ReturnType<typeof savedPost>>;

beforeEach(async () => {
  [owner, friend, stranger, waiting] = await Promise.all([newPerson(app), newPerson(app), newPerson(app), newPerson(app)]);
  await follow(friend.id, [owner]);
  await follow(owner.id, [friend]);
  await prisma.followRequest.create({ data: { followerId: waiting.id, followedId: owner.id } });
  post = await savedPost(owner.id);
  await makePrivate(owner.id);
});

const profile = `/api/profiles/`;

describe('[008-AC12] the profile of a private account', () => {
  it('a stranger sees who it is and the three numbers, and nothing else', async () => {
    for (const person of [stranger, waiting]) {
      const { status, body } = await person.get(profile + owner.username);
      expect(status).toBe(200);
      expect(body).toMatchObject({ username: owner.username, posts: 1, followers: 1, following: 1, isPrivate: true, followed: false, hasStories: false });

      for (const list of ['posts', 'followers', 'following']) {
        const refused = await person.get(`${profile}${owner.username}/${list}`);
        expect([list, refused.status, refused.body.code]).toEqual([list, 403, 'forbidden']);
      }
    }
  });

  it('it says to the one who waits, and to nobody else, that they have asked', async () => {
    const asked = async (person: Person) => (await person.get(profile + owner.username)).body.requested;
    expect([await asked(waiting), await asked(stranger), await asked(friend), await asked(owner)]).toEqual([true, false, false, false]);
  });

  it('[008-AC17] the owner and a follower get everything', async () => {
    for (const person of [owner, friend]) {
      expect((await person.get(`${profile}${owner.username}/posts`)).body.posts).toMatchObject([{ id: post.id }]);
      expect((await person.get(`${profile}${owner.username}/followers`)).body.people).toMatchObject([{ username: friend.username }]);
      expect((await person.get(`${profile}${owner.username}/following`)).body.people).toMatchObject([{ username: friend.username }]);
    }
  });
});

describe('[008-AC13] the feed and Explore', () => {
  const idsOf = async (person: Person, path: string) => {
    const { posts } = (await person.get(path)).body as { posts: { id: string }[] };
    return posts.map(({ id }) => id);
  };

  it('have nothing of a private account for a stranger, and the parts stay full', async () => {
    const author = await newPerson(app);
    // so new that nothing of other tests stands above them; every second one is closed
    const at = (i: number) => new Date(Date.now() + 60_000 - i * 1000);
    const open = [];
    for (let i = 0; i < 13; i++) {
      open.push((await savedPost(author.id, { createdAt: at(2 * i) })).id);
      await savedPost(owner.id, { createdAt: at(2 * i + 1) });
    }

    for (const person of [stranger, waiting]) {
      expect(await idsOf(person, '/api/feed')).toEqual(open.slice(0, 10));
      expect(await idsOf(person, '/api/explore')).toEqual(open.slice(0, 12));
    }
    await prisma.photo.deleteMany({ where: { ownerId: { in: [author.id, owner.id] } } });
    await prisma.post.deleteMany({ where: { authorId: { in: [author.id, owner.id] } } });
  });

  it('[008-AC17] have it for the owner and a follower', async () => {
    expect(await idsOf(friend, '/api/feed')).toContain(post.id);
    expect(await idsOf(owner, '/api/feed')).toContain(post.id);
  });
});

describe('[008-AC14] one post of a private account', () => {
  const text = 'a comment';

  it('is for a stranger as if there were none, and nothing changes', async () => {
    const saved = await prisma.postComment.create({ data: { postId: post.id, authorId: friend.id, requestId: randomUUID(), text } });
    // left while the account was still open
    const own = await prisma.postComment.create({ data: { postId: post.id, authorId: stranger.id, requestId: randomUUID(), text } });
    await prisma.postLike.create({ data: { postId: post.id, accountId: stranger.id } });
    const state = () =>
      prisma.post.findUniqueOrThrow({ where: { id: post.id }, include: { likes: true, comments: { include: { likes: true }, orderBy: { id: 'asc' } } } });
    const before = await state();

    const requests = (id: string) =>
      [
        ['get', `/api/posts/${id}`],
        ['patch', `/api/posts/${id}`, { caption: 'mine now' }],
        ['delete', `/api/posts/${id}`],
        ['put', `/api/posts/${id}/like`],
        ['delete', `/api/posts/${id}/like`],
        ['get', `/api/posts/${id}/comments`],
        ['post', `/api/posts/${id}/comments`, { requestId: randomUUID(), text }],
        ['delete', `/api/posts/${id}/comments/${own.id}`],
        ['get', `/api/posts/${id}/comments/${saved.id}/answers`],
        ['put', `/api/posts/${id}/comments/${saved.id}/like`],
        ['delete', `/api/posts/${id}/comments/${saved.id}/like`],
      ] satisfies import('./strangers.js').Request[];

    for (const person of [stranger, waiting]) await expectNothing(person, requests, post.id, randomUUID());
    expect(await state()).toEqual(before);
  });

  it('[008-AC17] is open to the owner and a follower', async () => {
    for (const person of [owner, friend]) {
      expect((await person.get(`/api/posts/${post.id}`)).status).toBe(200);
      expect((await person.put(`/api/posts/${post.id}/like`)).status).toBe(200);
      expect((await person.post(`/api/posts/${post.id}/comments`, { requestId: randomUUID(), text })).status).toBe(201);
    }
    expect((await owner.patch(`/api/posts/${post.id}`, { caption: 'new' })).body.caption).toBe('new');
  });
});

it('[008-AC16] no answer to a stranger has a file of a post', async () => {
  const paths = [`/api/posts/${post.id}`, '/api/feed', '/api/explore', `${profile}${owner.username}`, `${profile}${owner.username}/posts`, `/api/search?text=${owner.username}`];
  const answers = await Promise.all(paths.map(async (path) => JSON.stringify((await stranger.get(path)).body)));

  for (const { fileKey, smallKey } of post.photos) {
    expect(answers.join()).not.toContain(fileKey);
    expect(answers.join()).not.toContain(smallKey);
  }
  expect(JSON.stringify((await friend.get(paths[0]!)).body)).toContain(post.photos[0]!.fileKey);
});
