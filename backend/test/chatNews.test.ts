import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Person } from './posts.js';
import { startStorage } from './storage.js';

await startStorage();
const { createApp } = await import('../src/app.js');
const { newPerson } = await import('./posts.js');
const { emptyMessage, markRead, news, send } = await import('./chats.js');

// every account signs up from its own address
vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();

let anna: Person;
let boris: Person;

beforeEach(async () => {
  [anna, boris] = await Promise.all([newPerson(app), newPerson(app)]);
});

describe('the news', () => {
  it('[009-AC50] counts the chats with new messages, not the messages', async () => {
    const vera = await newPerson(app);
    expect(await news(anna)).toEqual({ unread: 0, mark: 0, requests: 0, notifications: 0, call: null });

    await send(boris, anna.username);
    const last = (await send(boris, anna.username)).body;
    const { id } = (await send(vera, anna.username)).body;
    expect([(await news(anna)).unread, (await news(boris)).unread]).toEqual([2, 0]);

    await markRead(anna, boris.username, last.number);
    expect((await news(anna)).unread).toBe(1);
    await emptyMessage(id);
    expect((await news(anna)).unread).toBe(0);
  });

  it('[009-AC8] [009-AC39] the mark grows for both with every change, and only then', async () => {
    const marks = async () => [(await news(anna)).mark, (await news(boris)).mark];
    const { number } = (await send(anna, boris.username)).body;
    expect(await marks()).toEqual([1, 1]);
    await markRead(boris, anna.username, number);
    expect(await marks()).toEqual([2, 2]);
    await markRead(boris, anna.username, number);
    expect(await marks()).toEqual([2, 2]);

    const vera = await newPerson(app);
    await send(vera, anna.username);
    expect(await marks()).toEqual([3, 2]);
  });
});

it('[009-AC43] nothing about chats without login', async () => {
  const chat = `/api/chats/with/${boris.username}`;
  const answers = await Promise.all([
    ...['/api/chats/news', '/api/chats', chat, `${chat}/changes?since=0`].map((path) => request(app).get(path)),
    request(app).put(`${chat}/read`).send({ to: 1 }),
  ]);
  expect(answers.map(({ status, body }) => [status, body.code])).toEqual(Array(5).fill([401, 'login_required']));
});
