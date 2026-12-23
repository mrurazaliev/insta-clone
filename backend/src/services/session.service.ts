import { createHash, randomBytes } from 'node:crypto';
import type { Locale, Theme } from '../generated/prisma/client.js';
import { prisma } from '../prisma.js';

// 30 days without visits, in milliseconds
export const sessionLifetime = 30 * 24 * 60 * 60 * 1000;

export type AccountInfo = { id: string; username: string; locale: Locale; theme: Theme };

// the database keeps only this, so a stolen copy of it lets nobody in (ADR-0005)
const hashOf = (token: string) => createHash('sha256').update(token).digest('hex');
const endFromNow = () => new Date(Date.now() + sessionLifetime);

export async function createSession(accountId: string) {
  const token = randomBytes(32).toString('base64url');
  await prisma.session.create({ data: { tokenHash: hashOf(token), accountId, expiresAt: endFromNow() } });
  return token;
}

export async function findSessionAccount(token: string): Promise<AccountInfo | null> {
  const session = await prisma.session.findUnique({
    where: { tokenHash: hashOf(token), expiresAt: { gt: new Date() } },
    select: { account: { select: { id: true, username: true, locale: true, theme: true } } },
  });
  return session?.account ?? null;
}

export async function extendSession(token: string) {
  await prisma.session.updateMany({ where: { tokenHash: hashOf(token) }, data: { expiresAt: endFromNow() } });
}

export async function deleteSession(token: string) {
  await prisma.session.deleteMany({ where: { tokenHash: hashOf(token) } });
}
