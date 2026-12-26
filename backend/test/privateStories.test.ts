import { randomUUID } from 'node:crypto';
import { beforeEach, expect, it, vi } from 'vitest';
import { startStorage } from './storage.js';

await startStorage();
const { createApp } = await import('../src/app.js');
const { prisma } = await import('../src/prisma.js');
const { newPerson } = await import('./posts.js');
const { follow, savedStory, watch } = await import('./stories.js');
const { expectNothing, makePrivate } = await import('./strangers.js');

// every account signs up from its own address
vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();

type Person = Awaited<ReturnType<typeof newPerson>>;
let owner: Person;
let friend: Person;
let stranger: Person;
let waiting: Person;
let story: Awaited<ReturnType<typeof savedStory>>;

beforeEach(async () => {
  [owner, friend, stranger, waiting] = await Promise.all([newPerson(app), newPerson(app), newPerson(app), newPerson(app)]);
  await follow(friend.id, [owner]);
  await prisma.followRequest.create({ data: { followerId: waiting.id, followedId: owner.id } });
  story = await savedStory(owner.id);
  await makePrivate(owner.id);
});

const text = 'a comment';

it('[008-AC15] a Story of a private account is for a stranger as if there were none, and nothing changes', async () => {
  // seen and discussed while the account was still open
  await watch(story.id, stranger.id);
  const own = await prisma.storyComment.create({ data: { storyId: story.id, authorId: stranger.id, requestId: randomUUID(), text } });
  const state = () => prisma.story.findUniqueOrThrow({ where: { id: story.id }, include: { views: true, comments: true, files: true } });
  const before = await state();

  const requests = (id: string) =>
    [
      ['get', `/api/stories/${id}/links`],
      ['put', `/api/stories/${id}/view`],
      ['put', `/api/stories/${id}/like`],
      ['delete', `/api/stories/${id}/like`],
      ['get', `/api/stories/${id}/viewers`],
      ['get', `/api/stories/${id}/comments`],
      ['post', `/api/stories/${id}/comments`, { requestId: randomUUID(), text }],
      ['delete', `/api/stories/${id}/comments/${own.id}`],
      ['delete', `/api/stories/${id}`],
    ] satisfies import('./strangers.js').Request[];

  for (const person of [stranger, waiting]) await expectNothing(person, requests, story.id, randomUUID());
  expect(await state()).toEqual(before);
});

it('[008-AC15] by the name of the author a stranger gets the same as for a person without Stories', async () => {
  const quiet = await newPerson(app);
  for (const person of [stranger, waiting]) {
    const [closed, none] = [await person.get(`/api/stories?author=${owner.username}`), await person.get(`/api/stories?author=${quiet.username}`)];
    expect([closed.status, closed.body]).toEqual([404, none.body]);
    expect((await person.get(`/api/profiles/${owner.username}`)).body.hasStories).toBe(false);
    expect((await person.get('/api/tray')).body.authors).toEqual([]);
  }
});

it('[008-AC15] whoever is no longer a follower loses the Stories at once', async () => {
  expect((await friend.get('/api/tray')).body.authors).toMatchObject([{ username: owner.username }]);

  await prisma.follow.deleteMany({ where: { followerId: friend.id } });

  expect((await friend.get('/api/tray')).body.authors).toEqual([]);
  expect((await friend.get(`/api/stories/${story.id}/links`)).status).toBe(404);
});

it('[008-AC16] no answer to a stranger has a file of a Story', async () => {
  const paths = [`/api/stories/${story.id}/links`, `/api/stories?author=${owner.username}`, '/api/tray', `/api/profiles/${owner.username}`];
  const answers = await Promise.all(paths.map(async (path) => JSON.stringify((await stranger.get(path)).body)));

  expect(answers.join()).not.toContain(story.file.fileKey);
  expect(JSON.stringify((await friend.get(paths[0]!)).body)).toContain(story.file.fileKey);
});

it('[008-AC17] the owner and a follower have everything', async () => {
  for (const person of [owner, friend]) {
    expect((await person.get(`/api/stories?author=${owner.username}`)).body.stories).toMatchObject([{ id: story.id }]);
    expect((await person.get(`/api/stories/${story.id}/links`)).status).toBe(200);
    expect((await person.get(`/api/profiles/${owner.username}`)).body.hasStories).toBe(true);
    expect((await person.post(`/api/stories/${story.id}/comments`, { requestId: randomUUID(), text })).status).toBe(201);
  }
  expect((await friend.put(`/api/stories/${story.id}/like`)).status).toBe(204);
  expect((await owner.get(`/api/stories/${story.id}/viewers`)).body.viewers).toMatchObject([{ username: friend.username, liked: true }]);
});
