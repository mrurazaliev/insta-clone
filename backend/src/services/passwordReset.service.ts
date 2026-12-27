import { randomBytes } from 'node:crypto';
import { lockAccount } from '../lib/lockAccount.js';
import { isMailOn, sendMail, siteLink } from '../lib/mail.js';
import { hashPassword } from '../lib/passwords.js';
import { resetLetter } from '../lib/resetLetter.js';
import { sha256 } from '../lib/sha256.js';
import { ApiError } from '../middlewares/errors.js';
import { loginKey, type Limits } from '../middlewares/limits.js';
import { prisma } from '../prisma.js';
import type { NewPasswordInput } from '../validation/auth.schema.js';

const linkMinutes = 30;

// Refuses in the same way whether there is such an account or not.
export function allowResetLetter(email: string, address: string, { resetsByEmail, resetsByAddress }: Limits) {
  if (!isMailOn()) throw new ApiError('mail_off');

  const key = sha256(email);
  refuseWhileClosed(resetsByEmail.wait(key), resetsByAddress.wait(address));
  resetsByEmail.take(key);
  resetsByAddress.take(address);
}

// Runs after the answer, so the time of the answer does not say whether there is such an account.
export async function sendResetLetter(email: string) {
  // the demo people: nobody reads such an address (020)
  if (email.endsWith('.invalid')) return;
  const account = await prisma.account.findUnique({ where: { email }, select: { id: true, locale: true } });
  if (!account) return;

  const token = randomBytes(32).toString('base64url');
  const link = { tokenHash: sha256(token), expiresAt: new Date(Date.now() + linkMinutes * 60_000) };
  // one row for an account: a new link takes the place of the previous one
  await prisma.passwordReset.upsert({ where: { accountId: account.id }, create: { accountId: account.id, ...link }, update: link });

  // a browser sends what stands after # to nobody, so the secret gets into no log
  await sendMail({ to: email, ...resetLetter(account.locale, siteLink(`/reset/new#${token}`), linkMinutes) });
}

// Sets a password by the link of a letter and ends every session of the account.
export async function setNewPassword({ token, password }: NewPasswordInput, address: string, { wrongResets, wrongByLogin }: Limits) {
  refuseWhileClosed(wrongResets.wait(address));
  wrongResets.take(address);

  try {
    const { email, username } = await changePassword(token, password);
    // the owner may have closed the login with wrong passwords a moment ago
    for (const login of [email, username]) wrongByLogin.forget(loginKey(address, login));
  } catch (err) {
    // the database failed, not the person
    if (!(err instanceof ApiError)) wrongResets.giveBack(address);
    throw err;
  }
  wrongResets.giveBack(address);
}

async function changePassword(token: string, password: string) {
  const link = { tokenHash: sha256(token), expiresAt: { gt: new Date() } };
  const found = await prisma.passwordReset.findUnique({ where: link, select: { accountId: true } });
  if (!found) throw new ApiError('link_expired');
  const passwordHash = await hashPassword(password);

  return lockAccount(found.accountId, async (tx) => {
    // of two requests with one link only the first finds it here
    const { count } = await tx.passwordReset.deleteMany({ where: link });
    if (count === 0) throw new ApiError('link_expired');

    await tx.session.deleteMany({ where: { accountId: found.accountId } });
    return tx.account.update({ where: { id: found.accountId }, data: { passwordHash }, select: { email: true, username: true } });
  });
}

function refuseWhileClosed(...waits: number[]) {
  const wait = Math.max(...waits);
  if (wait > 0) throw new ApiError('too_many_attempts', { minutes: Math.ceil(wait / 60_000) });
}
