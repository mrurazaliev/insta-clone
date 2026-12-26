import { randomUUID } from 'node:crypto';
import { beforeEach, expect, it, vi } from 'vitest';
import { startStorage } from './storage.js';

await startStorage();
const { createApp } = await import('../src/app.js');
const { prisma } = await import('../src/prisma.js');
const { newPerson } = await import('./posts.js');
const { emptyMessage, send, textsOf } = await import('./chats.js');
const { follow } = await import('./stories.js');
const { makePrivate } = await import('./strangers.js');

// every account signs up from its own address
vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();

type Person = Awaited<ReturnType<typeof newPerson>>;
let owner: Person;
let stranger: Person;

beforeEach(async () => {
  [owner, stranger] = await Promise.all([newPerson(app), newPerson(app)]);
  await makePrivate(owner.id);
});

const write = (text: string) => send(stranger, owner.username, text);
const refused = async (text: string) => {
  const { status, body } = await write(text);
  expect([status, body.code]).toEqual([403, 'reply_awaited']);
};

it('[008-AC22] a stranger writes to a private account once', async () => {
  expect((await write('one')).status).toBe(201);
  await refused('two');
  expect(await textsOf(stranger, owner)).toEqual(['one']);
});

it('[008-AC22] of several messages at once only one arrives', async () => {
  const statuses = (await Promise.all([write('one'), write('two'), write('three')])).map(({ status }) => status);

  expect(statuses.sort()).toEqual([201, 403, 403]);
  expect(await textsOf(stranger, owner)).toHaveLength(1);
});

it('[008-AC22] the same request again is the same message, not a second one', async () => {
  const requestId = randomUUID();
  const first = await send(stranger, owner.username, 'one', { requestId });
  const again = await send(stranger, owner.username, 'one', { requestId });

  expect([first.status, again.status, again.body.id]).toEqual([201, 200, first.body.id]);
});

it('[008-AC22] a deleted message does not give another one', async () => {
  await emptyMessage((await write('one')).body.id);
  await refused('two');
});

it('[008-AC22] a request to follow that waits gives nothing', async () => {
  await stranger.put(`/api/profiles/${owner.username}/follow`);
  await write('one');
  await refused('two');
});

it.each([
  ['the owner has answered', () => send(owner, stranger.username, 'an answer')],
  ['the owner let them follow', () => follow(stranger.id, [owner])],
  ['the account was opened', () => prisma.account.update({ where: { id: owner.id }, data: { isPrivate: false } })],
])('[008-AC22] there is no limit when %s', async (_, permit) => {
  await write('one');
  await refused('two');
  await permit();

  expect([(await write('two')).status, (await write('three')).status]).toEqual([201, 201]);
});

it('[008-AC22] nor when the owner wrote first, nor for the owner', async () => {
  for (const text of ['one', 'two']) expect((await send(owner, stranger.username, text)).status).toBe(201);
  for (const text of ['three', 'four']) expect((await write(text)).status).toBe(201);
});
