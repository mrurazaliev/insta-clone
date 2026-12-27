import { randomBytes } from 'node:crypto';
import type { Locale, Theme } from '../generated/prisma/client.js';
import { lockAccount } from '../lib/lockAccount.js';
import { publicFields } from '../lib/publicFields.js';
import { sha256 } from '../lib/sha256.js';
import { ApiError } from '../middlewares/errors.js';
import { prisma } from '../prisma.js';

// 30 days without visits, in milliseconds
export const sessionLifetime = 30 * 24 * 60 * 60 * 1000;

export type AccountInfo = { id: string; username: string; locale: Locale; theme: Theme };
export type CheckedAccount = AccountInfo & { passwordHash: string };

const endFromNow = () => new Date(Date.now() + sessionLifetime);

// The database keeps only the hash of a token, so a stolen copy of it lets nobody in (ADR-0005).
function newSession(accountId: string) {
  const token = randomBytes(32).toString('base64url');
  return { token, data: { tokenHash: sha256(token), accountId, expiresAt: endFromNow() } };
}

export async function createSession(accountId: string) {
  const { token, data } = newSession(accountId);
  await prisma.session.create({ data });
  return token;
}

// After a right password. If it was changed a moment ago, the old one must not open a session any more (043-AC10).
export function openSession({ id, passwordHash }: CheckedAccount) {
  return lockAccount(id, async (tx) => {
    if ((await tx.account.count({ where: { id, passwordHash } })) === 0) throw new ApiError('wrong_credentials');
    const { token, data } = newSession(id);
    await tx.session.create({ data });
    return token;
  });
}

export async function findSessionAccount(token: string): Promise<AccountInfo | null> {
  const session = await prisma.session.findUnique({
    where: { tokenHash: sha256(token), expiresAt: { gt: new Date() } },
    select: { account: { select: publicFields } },
  });
  return session?.account ?? null;
}

export async function extendSession(token: string) {
  await prisma.session.updateMany({ where: { tokenHash: sha256(token) }, data: { expiresAt: endFromNow() } });
}

export async function deleteSession(token: string) {
  await deleteSessions([token]);
}

export async function deleteSessions(tokens: string[]) {
  if (!tokens.length) return;
  await prisma.session.deleteMany({ where: { tokenHash: { in: [...new Set(tokens.map(sha256))] } } });
}
