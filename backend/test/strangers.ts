import { expect } from 'vitest';
import { prisma } from '../src/prisma.js';
import type { Person } from './posts.js';

// Import this file after the storage of the tests has started.

export const makePrivate = (id: string) => prisma.account.update({ where: { id }, data: { isPrivate: true } });

export type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';
export type Request = [method: Method, path: string, body?: object];

// The answers to requests about something closed are the same as about something that does not exist.
export async function expectNothing(person: Person, requests: (id: string) => Request[], closedId: string, inventedId: string) {
  const ask = async (id: string) => {
    const answers = [];
    for (const [method, path, body] of requests(id)) {
      const { status, body: answer } = await person[method](path, body);
      answers.push({ request: `${method} ${path.replaceAll(id, '…')}`, status, answer });
    }
    return answers;
  };
  const closed = await ask(closedId);

  expect(closed).toEqual(await ask(inventedId));
  for (const { request, status } of closed) expect([request, status]).toEqual([request, 404]);
}
