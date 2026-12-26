import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { uniqueAddress } from './helpers.js';
import type { Person } from './posts.js';
import { startStorage } from './storage.js';

await startStorage();
const { createApp } = await import('../src/app.js');
const { sweepCalls } = await import('../src/services/call.service.js');
const { newPerson } = await import('./posts.js');
const { chatOf, listChats, news, send } = await import('./chats.js');
const { makePrivate } = await import('./strangers.js');

// every account signs up from its own address
vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();

let anna: Person;
let boris: Person;

beforeEach(async () => {
  [anna, boris] = await Promise.all([newPerson(app), newPerson(app)]);
  await send(anna, boris.username);
});

afterEach(() => vi.useRealTimers());

const call = (from: Person, to: Person, changes: object = {}) =>
  from.post('/api/calls', { username: to.username, video: false, offer: 'the offer', ...changes }).set('X-Forwarded-For', uniqueAddress());
const started = async (video = false) => (await call(anna, boris, { video })).body.id as string;
const read = async (person: Person, id: string) => (await person.get(`/api/calls/${id}`)).body;
const answer = (person: Person, id: string, text = 'the answer') => person.post(`/api/calls/${id}/answer`, { answer: text });
const end = (person: Person, id: string) => person.delete(`/api/calls/${id}`);
const incoming = async (person: Person) => (await news(person) as unknown as { call: { id: string } | null }).call;
const kinds = async () => (await chatOf(anna, boris))!.messages.slice(1).map(({ kind, authorId }) => [kind, authorId]);
const codeOf = ({ status, body }: { status: number; body: { code?: string } }) => [status, body.code];

// only the clock is false: the database and the requests need real timers
const waitFor = async (ms: number, alive: [Person, string][] = []) => {
  for (let passed = 0; passed < ms; passed += 5000) {
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + Math.min(5000, ms - passed) });
    for (const [person, id] of alive) await read(person, id);
    await sweepCalls();
  }
};

it('[028-AC1] a call rings for the other person, with the name and the picture', async () => {
  const { status, body } = await call(anna, boris, { video: true });
  expect(status).toBe(201);
  expect(body).toMatchObject({ own: true, video: true, state: 'ringing', answer: null, peer: { username: boris.username } });

  expect(await incoming(boris)).toEqual({ id: body.id, video: true, peer: { username: anna.username, name: '', avatar: null } });
  expect(await incoming(anna)).toBeNull();
  expect(await read(boris, body.id)).toMatchObject({ own: false, offer: 'the offer', peer: { username: anna.username } });
});

it('[028-AC2] the caller gets the answer, and nothing rings any more', async () => {
  const id = await started();
  expect((await answer(boris, id)).status).toBe(204);
  expect(await read(anna, id)).toMatchObject({ state: 'answered', answer: 'the answer' });
  expect(await incoming(boris)).toBeNull();
});

describe('[028-AC3] the end of a conversation', () => {
  it.each([['the caller', () => anna], ['the other one', () => boris]])('%s hangs up', async (_, who) => {
    const id = await started();
    await answer(boris, id);
    expect((await end(who(), id)).status).toBe(204);
    for (const person of [anna, boris]) expect(await read(person, id)).toMatchObject({ state: 'ended', end: 'over' });
    expect(await kinds()).toEqual([]);
  });

  it('a tab that is silent for 15 seconds ends it, one that asks does not', async () => {
    const id = await started();
    await answer(boris, id);
    await waitFor(40_000, [[anna, id], [boris, id]]);
    expect(await read(anna, id)).toMatchObject({ state: 'answered' });

    await waitFor(15_000, [[anna, id]]);
    expect(await read(anna, id)).toMatchObject({ state: 'ended', end: 'over' });
  });

  it('it is remembered for a minute', async () => {
    const id = await started();
    await end(boris, id);
    await waitFor(55_000);
    expect(await read(anna, id)).toMatchObject({ state: 'ended' });
    await waitFor(5000);
    expect((await anna.get(`/api/calls/${id}`)).status).toBe(404);
  });
});

it('[028-AC4] a declined call leaves nothing in the chat', async () => {
  const id = await started();
  await end(boris, id);
  expect(await read(anna, id)).toMatchObject({ state: 'ended', end: 'declined' });
  expect(await incoming(boris)).toBeNull();
  expect(await kinds()).toEqual([]);
});

describe('[028-AC5] a missed call', () => {
  it('after 30 seconds, not earlier, one message from the caller that is not read', async () => {
    const id = await started();
    await waitFor(25_000, [[anna, id]]);
    expect(await incoming(boris)).not.toBeNull();

    await waitFor(5000, [[anna, id]]);
    await Promise.all([sweepCalls(), end(anna, id), end(boris, id)]);
    expect(await read(anna, id)).toMatchObject({ state: 'ended', end: 'missed' });
    expect(await incoming(boris)).toBeNull();
    expect(await kinds()).toEqual([['missed_call', anna.id]]);
    const { chats } = (await listChats(boris)).body;
    expect(chats[0]).toMatchObject({ unread: true, last: { kind: 'missed_call', own: false, text: null } });
  });

  it('when the caller changed their mind, with a video', async () => {
    await end(anna, await started(true));
    expect(await kinds()).toEqual([['missed_video_call', anna.id]]);
  });

  it('when the tab of the caller was closed', async () => {
    await started();
    await waitFor(15_000);
    expect(await kinds()).toEqual([['missed_call', anna.id]]);
  });
});

describe('[028-AC6] one call at a time', () => {
  it('whoever rings or talks is busy, for the others and themselves', async () => {
    const vera = await newPerson(app);
    await send(vera, boris.username);
    await send(vera, anna.username);
    const id = await started();
    const tries = async () => [codeOf(await call(vera, boris)), codeOf(await call(vera, anna)), codeOf(await call(boris, vera))];

    expect(await tries()).toEqual(Array(3).fill([409, 'busy']));
    await answer(boris, id);
    expect(await tries()).toEqual(Array(3).fill([409, 'busy']));
    await end(anna, id);
    expect((await call(vera, boris)).status).toBe(201);
  });

  it('two who call each other have one call, and it is incoming for the later one', async () => {
    const [first, second] = await Promise.all([call(anna, boris), call(boris, anna)]);
    expect(first.body.id).toBe(second.body.id);
    expect([first.status, second.status].sort()).toEqual([200, 201]);
    expect([first.body.own, second.body.own].sort()).toEqual([false, true]);
  });

  it('calling again after a lost answer is the same person calling, not a busy one', async () => {
    const lost = await started();
    const again = await call(anna, boris);
    expect(again.status).toBe(201);
    expect(await incoming(boris)).toMatchObject({ id: again.body.id });
    expect(await read(anna, lost)).toMatchObject({ state: 'ended' });
    expect(await kinds()).toEqual([]);
  });
});

describe('[028-AC11] only for the two of a call', () => {
  it('a stranger gets «not found», and so does a caller who answers', async () => {
    const vera = await newPerson(app);
    const id = await started();
    const answers = await Promise.all([vera.get(`/api/calls/${id}`), answer(vera, id), end(vera, id), answer(anna, id), anna.get('/api/calls/nothing')]);
    expect(answers.map(codeOf)).toEqual(Array(5).fill([404, 'not_found']));
    expect(await read(anna, id)).toMatchObject({ state: 'ringing' });
  });

  it('nobody calls without a chat, or themselves, or with a bad request', async () => {
    const vera = await newPerson(app);
    expect(codeOf(await call(vera, boris))).toEqual([404, 'not_found']);
    expect(codeOf(await call(anna, anna))).toEqual([404, 'not_found']);
    for (const changes of [{ offer: '' }, { offer: 'x'.repeat(50_001) }, { video: 'yes' }]) {
      expect(codeOf(await call(anna, boris, changes))).toEqual([400, 'bad_request']);
    }
  });

  it('a stranger who waits for an answer of a private account does not call it', async () => {
    await makePrivate(boris.id);
    expect(codeOf(await call(anna, boris))).toEqual([403, 'reply_awaited']);
    await send(boris, anna.username);
    expect((await call(anna, boris)).status).toBe(201);
  });

  it('10 calls in a minute from an account', async () => {
    for (let i = 0; i < 10; i++) await call(anna, boris);
    expect(codeOf(await call(anna, boris))).toEqual([429, 'too_many_requests']);
  });

  it('30 calls in a minute from an address', async () => {
    const people = await Promise.all(Array.from({ length: 4 }, () => newPerson(app)));
    const address = uniqueAddress();
    const statuses: number[] = [];
    for (let i = 0; i < 31; i++) {
      const res = await people[i % 4]!.post('/api/calls', {}).set('X-Forwarded-For', address);
      statuses.push(res.status);
    }
    expect(statuses).toEqual([...Array(30).fill(400), 429]);
  });
});

it('[028-AC13] the first tab that answers wins', async () => {
  const id = await started();
  const answers = await Promise.all([answer(boris, id, 'one tab'), answer(boris, id, 'another tab')]);
  expect(answers.map(({ status }) => status).sort()).toEqual([204, 409]);
  const winner = answers[0]!.status === 204 ? 'one tab' : 'another tab';
  expect((await read(anna, id)).answer).toBe(winner);
  // the same tab again: its answer was lost
  expect((await answer(boris, id, winner)).status).toBe(204);
});

it('[028-AC14] a call that is over cannot be answered', async () => {
  const id = await started();
  await end(anna, id);
  expect(codeOf(await answer(boris, id))).toEqual([409, 'call_over']);
});

it('[028-AC15] a missed call is a notification until its message is deleted', async () => {
  await end(anna, await started());
  await end(anna, await started(true));
  const count = async (person: Person) => (await news(person) as unknown as { notifications: number }).notifications;
  expect([await count(boris), await count(anna)]).toEqual([2, 0]);
  const { notifications } = (await boris.get('/api/notifications')).body;
  expect(notifications).toMatchObject([
    { kind: 'missedVideoCall', username: anna.username, available: true },
    { kind: 'missedCall', username: anna.username, available: true },
  ]);

  const [, message] = (await chatOf(anna, boris))!.messages;
  await anna.delete(`/api/messages/${message!.id}`);
  expect(await count(boris)).toBe(1);
});
