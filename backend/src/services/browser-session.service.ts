import { publicFields } from '../lib/publicFields.js';
import { sha256 } from '../lib/sha256.js';
import { ApiError } from '../middlewares/errors.js';
import { prisma } from '../prisma.js';
import { createSession, deleteSession, extendSession, type AccountInfo } from './session.service.js';

const maxBrowserAccounts = 5;

// Only sessions supplied by this browser participate. The active token comes first, one per account.
export async function readBrowserSessions(current: string, others: string[]) {
  const tokens = [...new Set([current, ...others])];
  const rows = await prisma.session.findMany({
    where: { tokenHash: { in: tokens.map(sha256) }, expiresAt: { gt: new Date() } },
    select: { tokenHash: true, account: { select: { ...publicFields, avatarKey: true } } },
  });
  const byHash = new Map(rows.map((row) => [row.tokenHash, row.account]));
  if (!byHash.has(sha256(current))) throw new ApiError('login_required');
  const seen = new Set<string>();
  const sessions = [];
  for (const token of tokens) {
    const account = byHash.get(sha256(token));
    if (!account || seen.has(account.id)) continue;
    seen.add(account.id);
    sessions.push({ token, account });
    if (sessions.length === maxBrowserAccounts) break;
  }
  return sessions;
}

export async function addBrowserAccount(account: AccountInfo, current: string, others: string[]) {
  const sessions = await readBrowserSessions(current, others);
  const existing = sessions.find((session) => session.account.id === account.id);
  if (!existing && sessions.length >= maxBrowserAccounts) throw new ApiError('too_many_accounts');
  const token = existing?.token ?? await createSession(account.id);
  if (existing) await extendSession(token);
  return { token, others: sessions.filter((session) => session.account.id !== account.id).map((session) => session.token) };
}

export async function switchBrowserAccount(username: string, current: string, others: string[]) {
  const sessions = await readBrowserSessions(current, others);
  const chosen = sessions.slice(1).find((session) => session.account.username === username);
  if (!chosen) throw new ApiError('not_found');
  await extendSession(chosen.token);
  return {
    ...chosen,
    others: sessions.filter((session) => session.token !== chosen.token).map((session) => session.token),
  };
}

export async function removeBrowserAccount(username: string, current: string, others: string[]) {
  const sessions = await readBrowserSessions(current, others);
  const chosen = sessions.slice(1).find((session) => session.account.username === username);
  if (!chosen) throw new ApiError('not_found');
  await deleteSession(chosen.token);
  return sessions.slice(1).filter((session) => session.token !== chosen.token).map((session) => session.token);
}
