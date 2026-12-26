import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Person } from './posts.js';
import { startStorage } from './storage.js';

await startStorage();
const { createApp } = await import('../src/app.js');
const { prisma } = await import('../src/prisma.js');
const { newPerson } = await import('./posts.js');
const { chatOf, news, readChat, send } = await import('./chats.js');
const { sweepCalls } = await import('../src/services/call.service.js');
const { uniqueAddress } = await import('./helpers.js');

// every account signs up from its own address
vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();
let anna: Person;
let boris: Person;

beforeEach(async () => {
  [anna, boris] = await Promise.all([newPerson(app), newPerson(app)]);
  await send(anna, boris.username);
  await readAll(boris);
});
afterEach(() => void vi.restoreAllMocks());

const readAll = (person: Person) => prisma.chatMember.updateMany({ where: { accountId: person.id }, data: { readTo: 1 } });
const call = (from: Person, to: Person, body: object = {}) =>
  from.post('/api/calls', { username: to.username, video: false, offer: 'the offer', ...body }).set('X-Forwarded-For', uniqueAddress());
const started = async (video = false) => (await call(anna, boris, { video })).body.id as string;
const read = async (person: Person, id: string) => (await person.get(`/api/calls/${id}`)).body;
const answer = (person: Person, id: string) => person.post(`/api/calls/${id}/answer`, { answer: 'the answer' });
const hangUp = (person: Person, id: string) => person.delete(`/api/calls/${id}`);
const incoming = async (person: Person) => (await news(person)).call;
const kinds = async () => (await chatOf(anna, boris))!.messages.map(({ kind }) => kind);

// the clock of the server moves, and the people who are there ask meanwhile
async function pass(seconds: number, id: string, ...there: Person[]) {
  let now = Date.now();
  const clock = vi.spyOn(Date, 'now').mockImplementation(() => now);
  for (let i = 0; i < seconds; i++) {
    now += 1000;
    if (i % 3 === 0) for (const person of there) await read(person, id);
    await sweepCalls();
  }
  clock.mockImplementation(() => now);
}

it('[028-AC1] a call rings for the other person only, and is answered', async () => {
  const res = await call(anna, boris, { video: true });
  expect(res.status).toBe(201);
  const { id } = res.body;
  expect(res.body).toMatchObject({ own: true, video: true, state: 'ringing', offer: 'the offer', answer: null, peer: { username: boris.username } });
  expect(await incoming(boris)).toEqual({ id, video: true, peer: { username: anna.username, name: '', avatar: null } });
  expect(await incoming(anna)).toBeNull();
  expect(await read(boris, id)).toMatchObject({ own: false, offer: 'the offer', peer: { username: anna.username } });

  expect((await answer(boris, id)).status).toBe(204);

  expect(await read(anna, id)).toMatchObject({ state: 'answered', answer: 'the answer' });
  expect(await incoming(boris)).toBeNull();
});

it('[028-AC3] one hangs up, and it is over for both without a trace', async () => {
  const id = await started();
  await answer(boris, id);
  expect((await hangUp(boris, id)).status).toBe(204);
  for (const person of [anna, boris]) expect(await read(person, id)).toMatchObject({ state: 'ended', end: 'over' });
  expect(await kinds()).toEqual(['text']);
  // both are free again
  expect((await call(boris, anna)).status).toBe(201);
});

it('[028-AC3] a tab that is gone ends the conversation in 15 seconds, one that asks does not', async () => {
  const id = await started();
  await answer(boris, id);
  await pass(60, id, anna, boris);
  expect((await read(anna, id)).state).toBe('answered');
  await pass(16, id, anna);
  expect(await read(anna, id)).toMatchObject({ state: 'ended', end: 'over' });
});

it('[028-AC4] declined: the caller learns it, nothing is written', async () => {
  const id = await started();
  await hangUp(boris, id);
  expect(await read(anna, id)).toMatchObject({ state: 'ended', end: 'declined' });
  expect(await incoming(boris)).toBeNull();
  expect(await kinds()).toEqual(['text']);
});

it('[028-AC15] a missed call is a new notification, and goes with its message', async () => {
  const notifications = async (person: Person) => [(await news(person)).notifications, (await person.get('/api/notifications')).body.notifications];
  expect(await notifications(boris)).toEqual([0, []]);
  await hangUp(anna, await started(true));
  await hangUp(anna, await started());

  const [number, rows] = await notifications(boris);
  const row = { username: anna.username, available: true, postId: null, photo: null, text: null };
  expect(number).toBe(2);
  expect(rows).toMatchObject([{ ...row, kind: 'missedCall' }, { ...row, kind: 'missedVideoCall' }]);
  expect(await notifications(anna)).toEqual([0, []]);

  const { messages } = (await readChat(anna, boris.username)).body;
  await anna.delete(`/api/messages/${messages.at(-1).id}`);
  expect((await notifications(boris))[0]).toBe(1);
});

describe('[028-AC5] a missed call', () => {
  it('nobody answers for 30 seconds: one unread message of the caller', async () => {
    const id = await started();
    await pass(28, id, anna);
    expect(await incoming(boris)).not.toBeNull();
    await pass(3, id, anna);

    expect(await read(anna, id)).toMatchObject({ state: 'ended', end: 'missed' });
    expect(await incoming(boris)).toBeNull();
    expect(await kinds()).toEqual(['text', 'missed_call']);
    expect((await news(boris)).unread).toBe(1);
    expect((await readChat(boris, anna.username)).body.messages[1]).toMatchObject({ kind: 'missed_call', author: anna.username, text: null });
  });

  it('cancelled by the caller, however many times it is said', async () => {
    const id = await started(true);
    await Promise.all([hangUp(anna, id), hangUp(anna, id), sweepCalls()]);
    await hangUp(boris, id);
    expect(await kinds()).toEqual(['text', 'missed_video_call']);
  });

  it('the caller closed the tab', async () => {
    const id = await started();
    await pass(16, id);
    expect(await incoming(boris)).toBeNull();
    expect(await kinds()).toEqual(['text', 'missed_call']);
  });

  it('is forgotten by the server after a minute, the message stays', async () => {
    const id = await started();
    await hangUp(anna, id);
    await pass(61, id);
    expect((await anna.get(`/api/calls/${id}`)).status).toBe(404);
    expect(await kinds()).toEqual(['text', 'missed_call']);
  });
});

it('[028-AC6] busy while it rings and while they talk', async () => {
  const vera = await newPerson(app);
  await send(vera, boris.username);
  await send(vera, anna.username);
  const id = await started();
  const refused = async () => {
    for (const person of [anna, boris]) {
      const res = await call(vera, person);
      expect([res.status, res.body.code]).toEqual([409, 'busy']);
    }
  };
  await refused();
  await answer(boris, id);
  await refused();
  expect((await chatOf(vera, boris))!.messages).toHaveLength(1);
});

it('[028-AC6] two call each other: the second gets the call of the first', async () => {
  const [one, other] = await Promise.all([call(anna, boris), call(boris, anna)]);
  expect(one.body.id).toBe(other.body.id);
  expect([one.body.own, other.body.own].sort()).toEqual([false, true]);
});

it('[028-AC11] a stranger finds no call, and nobody is called without a chat', async () => {
  const vera = await newPerson(app);
  const id = await started();
  const answers = [await vera.get(`/api/calls/${id}`), await answer(vera, id), await hangUp(vera, id), await call(vera, anna), await call(anna, anna)];
  expect(answers.map(({ status }) => status)).toEqual([404, 404, 404, 404, 404]);
  expect((await read(anna, id)).state).toBe('ringing');
});

it('[028-AC11] a private account that waits for a first answer cannot be called', async () => {
  const vera = await newPerson(app);
  await prisma.account.update({ where: { id: vera.id }, data: { isPrivate: true } });
  await send(anna, vera.username);
  expect((await call(anna, vera)).body.code).toBe('reply_awaited');
  await send(vera, anna.username);
  expect((await call(anna, vera)).status).toBe(201);
});

it('[028-AC11] wrong requests, and 10 calls a minute', async () => {
  for (const wrong of [{ offer: '' }, { offer: 'x'.repeat(50_001) }, { video: 'yes' }]) expect((await call(anna, boris, wrong)).status).toBe(400);
  expect((await answer(boris, 'nothing')).status).toBe(404);
  for (let i = 0; i < 7; i++) await hangUp(anna, await started());
  expect((await call(anna, boris)).status).toBe(429);
});

it('[028-AC11] 30 calls a minute from one address', async () => {
  const people = await Promise.all(Array.from({ length: 4 }, () => newPerson(app)));
  const statuses: number[] = [];
  for (const person of people) {
    for (let i = 0; i < 8; i++) statuses.push((await person.post('/api/calls', {}).set('X-Forwarded-For', '203.0.113.28')).status);
  }
  expect([statuses.filter((status) => status === 400).length, statuses.filter((status) => status === 429).length]).toEqual([30, 2]);
});

it('[028-AC13] [028-AC14] the first answer wins, and an ended call cannot be answered', async () => {
  const id = await started();
  expect((await answer(anna, id)).body.code).toBe('call_over');
  const answers = await Promise.all([answer(boris, id), answer(boris, id)]);
  expect(answers.map(({ status }) => status).sort()).toEqual([204, 409]);
  await hangUp(anna, id);
  expect((await answer(boris, id)).body.code).toBe('call_over');
});
