import { randomBytes } from 'node:crypto';
import { expect, it } from 'vitest';
import { prisma } from '../src/prisma.js';

const name = () => 'u' + randomBytes(6).toString('hex');
const row = (email: string, username: string) => ({ email, username, passwordHash: 'x', locale: 'en' as const, theme: 'device' as const });

it.each(['email', 'username'] as const)('[002-AC18] the database refuses a second account with the same %s', async (field) => {
  const same = name();
  const first = row(field === 'email' ? same : name(), field === 'username' ? same : name());
  const second = row(field === 'email' ? same : name(), field === 'username' ? same : name());

  const results = await Promise.allSettled([prisma.account.create({ data: first }), prisma.account.create({ data: second })]);

  expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
});

it('[002-AC18] an account is read without its password hash and email', async () => {
  const created = await prisma.account.create({ data: row(name(), name()) });

  expect(created).not.toHaveProperty('passwordHash');
  expect(created).not.toHaveProperty('email');
});
