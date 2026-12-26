import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { startStorage } from './storage.js';

await startStorage();
const { createApp } = await import('../src/app.js');
const { prisma } = await import('../src/prisma.js');
const { newPerson } = await import('./posts.js');
const { deleteStories, follow, hoursAgo, savedStory, watch } = await import('./stories.js');

// every account signs up from its own address
vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();

type Person = Awaited<ReturnType<typeof newPerson>>;
let anna: Person;
let boris: Person;
let vera: Person;

beforeEach(async () => {
  await deleteStories();
  [anna, boris, vera] = await Promise.all([newPerson(app), newPerson(app), newPerson(app)]);
  await Promise.all([follow(anna.id, [boris, vera]), follow(boris.id, [anna]), follow(vera.id, [boris])]);
});

// the row with only the names of the authors; their avatars have tests of their own (022-AC7)
const tray = async (person: Person, after = '') => {
  const { own, authors, next } = (await person.get(`/api/tray${after && `?after=${after}`}`)).body;
  return { own, authors: authors.map(({ username }: { username: string }) => username), next };
};

describe('[010-AC1] the row has the authors of unseen Stories', () => {
  it('those with a newer unseen Story go first', async () => {
    await savedStory(boris.id, { createdAt: hoursAgo(5) });
    await savedStory(vera.id, { createdAt: hoursAgo(4) });
    await savedStory(boris.id, { createdAt: hoursAgo(3) });

    expect(await tray(anna)).toEqual({ own: false, authors: [boris.username, vera.username], next: null });
  });

  it('a Story that was seen does not count for the place', async () => {
    await savedStory(boris.id, { createdAt: hoursAgo(5) });
    await savedStory(vera.id, { createdAt: hoursAgo(4) });
    const newest = await savedStory(boris.id, { createdAt: hoursAgo(3) });
    await watch(newest.id, anna.id);

    expect((await tray(anna)).authors).toEqual([vera.username, boris.username]);
  });

  it('own Stories are told apart from the others', async () => {
    await savedStory(anna.id);

    expect(await tray(anna)).toEqual({ own: true, authors: [], next: null });
    expect(await tray(boris)).toEqual({ own: false, authors: [anna.username], next: null });
  });

  it('only those whom the person follows are there; Stories of the others stay open by name', async () => {
    const stranger = await newPerson(app);
    await savedStory(stranger.id);
    await savedStory(boris.id);

    expect(await tray(anna)).toEqual({ own: false, authors: [boris.username], next: null });
    expect((await anna.get(`/api/stories?author=${stranger.username}`)).body.stories).toHaveLength(1);

    await anna.delete(`/api/profiles/${boris.username}/follow`);
    expect((await tray(anna)).authors).toEqual([]);
  });

  it('deleted ones and those that ended are not there', async () => {
    await savedStory(boris.id, { deletedAt: new Date(), color: null });
    await savedStory(vera.id, { createdAt: hoursAgo(24) });
    await savedStory(anna.id, { createdAt: hoursAgo(24) });

    expect(await tray(anna)).toEqual({ own: false, authors: [], next: null });
  });
});

it('[010-AC67] an author whose Stories were all seen is gone, for the others they stay', async () => {
  const first = await savedStory(boris.id);
  const second = await savedStory(boris.id);
  await watch(first.id, anna.id);
  expect((await tray(anna)).authors).toEqual([boris.username]);

  await watch(second.id, anna.id);

  expect((await tray(anna)).authors).toEqual([]);
  expect((await tray(vera)).authors).toEqual([boris.username]);
  expect((await tray(boris)).own).toBe(true);
});

describe('[010-AC4] the next part neither repeats nor misses an author', () => {
  let authors: Person[];

  // from the newest Story to the oldest
  beforeEach(async () => {
    authors = await Promise.all(Array.from({ length: 25 }, () => newPerson(app)));
    await follow(anna.id, authors);
  });

  const names = (people: Person[]) => people.map(({ username }) => username);

  it('[010-AC101] when Stories have the same time, and without the id of an account', async () => {
    const createdAt = hoursAgo(1);
    for (const { id } of authors) await savedStory(id, { createdAt });

    const first = await tray(anna);
    const second = await tray(anna, first.next);

    expect([first.authors.length, second.authors.length, second.next]).toEqual([20, 5, null]);
    expect(first.next).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-/);
    expect([...first.authors, ...second.authors].sort()).toEqual(names(authors).sort());
  });

  it('when some were seen and some published more meanwhile', async () => {
    const older = [];
    const newer = [];
    for (const [i, { id }] of authors.entries()) {
      older.push(await savedStory(id, { createdAt: hoursAgo(20 + i / 100) }));
      newer.push(await savedStory(id, { createdAt: hoursAgo(1 + i / 100) }));
    }
    const first = await tray(anna);
    expect(first.authors).toEqual(names(authors.slice(0, 20)));

    // one shown author was seen whole, another only in the newest Story: now it stands by the oldest one
    for (const story of [older[0]!, newer[0]!, newer[1]!, newer[22]!]) await watch(story.id, anna.id);
    // published after the first part: one that was shown and one that was not
    await savedStory(authors[2]!.id);
    await savedStory(authors[23]!.id);

    const second = await tray(anna, first.next);

    expect([second.authors, second.next]).toEqual([names(authors.slice(20)), null]);
  });

  it('when one that was not shown yet was seen or deleted', async () => {
    const stories = [];
    for (const [i, { id }] of authors.entries()) stories.push(await savedStory(id, { createdAt: hoursAgo(1 + i / 100) }));
    const { next } = await tray(anna);

    await watch(stories[21]!.id, anna.id);
    await prisma.story.update({ where: { id: stories[22]!.id }, data: { deletedAt: new Date() } });

    expect((await tray(anna, next)).authors).toEqual(names([authors[20]!, authors[23]!, authors[24]!]));
  });

  it('exactly 20 authors have no next part', async () => {
    for (const { id } of authors.slice(5)) await savedStory(id);

    const { authors: shown, next } = await tray(anna);

    expect([shown.length, next]).toEqual([20, null]);
  });

  it('[010-AC102] a request for 100 authors gets 20', async () => {
    for (const { id } of authors) await savedStory(id);

    expect((await anna.get('/api/tray?limit=100&take=100')).body.authors).toHaveLength(20);
  });
});

it.each(['', 'anything', '2026-12-24T10:00:00.000Z_01a2a98e-2c9d-7562-b2d7-cd435acf9afc', '2026-12-24T10:00:00.000Z_2026-12-24T10:00:00.000Z_%00'])(
  'a wrong place in the row, "%s", is refused',
  async (after) => {
    const res = await anna.get(`/api/tray?after=${after}`);

    expect([res.status, res.body.code]).toEqual([400, 'bad_request']);
  },
);

it('[010-AC99] a guest gets no row', async () => {
  await savedStory(boris.id);

  const res = await request(app).get('/api/tray');

  expect([res.status, res.body]).toEqual([401, { code: 'login_required', message: expect.any(String) }]);
});
