import { beforeEach, expect, it, vi } from 'vitest';
import { startStorage } from './storage.js';

await startStorage();
const { createApp } = await import('../src/app.js');
const { newPerson } = await import('./posts.js');
const { hoursAgo, savedStory, watch } = await import('./stories.js');

// every account signs up from its own address
vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();

type Person = Awaited<ReturnType<typeof newPerson>>;
let anna: Person;
let boris: Person;

beforeEach(async () => {
  [anna, boris] = await Promise.all([newPerson(app), newPerson(app)]);
});

const hasStories = async (viewer: Person, person: Person) => (await viewer.get(`/api/profiles/${person.username}`)).body.hasStories;

it('[026-AC8] another person has something to watch until everything is seen, also without a subscription', async () => {
  expect(await hasStories(anna, boris)).toBe(false);
  const [first, second] = [await savedStory(boris.id), await savedStory(boris.id)];

  await watch(first.id, anna.id);
  expect(await hasStories(anna, boris)).toBe(true);
  await watch(second.id, anna.id);
  expect(await hasStories(anna, boris)).toBe(false);
});

it('[026-AC8] one\'s own active Stories are always there to watch', async () => {
  expect((await anna.get('/api/profiles')).body.hasStories).toBe(false);
  const { id } = await savedStory(anna.id);
  await watch(id, boris.id);

  expect((await anna.get('/api/profiles')).body.hasStories).toBe(true);
  expect(await hasStories(anna, anna)).toBe(true);
});

it('[026-AC8] those that ended or were deleted do not count', async () => {
  for (const person of [anna, boris]) {
    await savedStory(person.id, { createdAt: hoursAgo(24) });
    await savedStory(person.id, { deletedAt: new Date(), color: null });
    expect(await hasStories(anna, person)).toBe(false);
  }
});

it('[026-AC8] the answer to a change says it too', async () => {
  await savedStory(boris.id);

  expect((await anna.put(`/api/profiles/${boris.username}/follow`)).body).toMatchObject({ followed: true, hasStories: true });
});
