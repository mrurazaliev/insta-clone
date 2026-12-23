import { createHash } from 'node:crypto';
import { Prisma } from '../generated/prisma/client.js';
import { hashPassword, unknownHash, verifyPassword } from '../lib/passwords.js';
import { ApiError } from '../middlewares/errors.js';
import type { Limits } from '../middlewares/limits.js';
import { prisma } from '../prisma.js';
import type { LoginInput, RegisterInput } from '../validation/auth.schema.js';
import { reservedUsernames } from '../validation/reservedUsernames.js';

// what an answer may say about an account (R-054)
const publicFields = { id: true, username: true, locale: true, theme: true } as const;

export async function createAccount(input: RegisterInput, address: string, limits: Limits) {
  if (limits.accountsByAddress.wait(address) > 0) throw new ApiError('too_many_requests');
  limits.accountsByAddress.take(address);

  try {
    return await saveAccount(input);
  } catch (err) {
    // only accounts that were made count
    limits.accountsByAddress.giveBack(address);
    throw err;
  }
}

async function saveAccount({ password, ...data }: RegisterInput) {
  await ensureFree(data.email, data.username);
  const passwordHash = await hashPassword(password);

  try {
    return await prisma.account.create({ data: { ...data, passwordHash }, select: publicFields });
  } catch (err) {
    // somebody took the email or the name a moment ago: say which one
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      await ensureFree(data.email, data.username);
    }
    throw err;
  }
}

export async function checkPassword(input: LoginInput, address: string, { wrongByLogin, wrongByAddress }: Limits) {
  // a hash, so that very long logins do not fill the memory
  const key = `${address} ${createHash('sha256').update(input.login).digest('hex')}`;
  const wait = Math.max(wrongByLogin.wait(key), wrongByAddress.wait(address));
  if (wait > 0) throw new ApiError('too_many_attempts', { minutes: Math.ceil(wait / 60_000) });

  // no await between the check above and these two lines, so many tries at once cannot slip through
  wrongByLogin.take(key);
  wrongByAddress.take(address);
  const giveBack = () => {
    wrongByLogin.giveBack(key);
    wrongByAddress.giveBack(address);
  };

  let account;
  try {
    account = await findByPassword(input);
  } catch (err) {
    // the database failed, not the person
    giveBack();
    throw err;
  }
  if (!account) throw new ApiError('wrong_credentials');

  wrongByLogin.forget(key);
  wrongByAddress.giveBack(address);
  return account;
}

async function findByPassword({ login, password }: LoginInput) {
  const account = await prisma.account.findUnique({
    // a username cannot hold "@"
    where: login.includes('@') ? { email: login } : { username: login },
    select: { ...publicFields, passwordHash: true },
  });
  const right = await verifyPassword(account?.passwordHash ?? (await unknownHash), password);

  return right ? account : null;
}

async function ensureFree(email: string, username: string) {
  const found = await prisma.account.findMany({
    where: { OR: [{ email }, { username }] },
    select: { email: true, username: true },
  });

  const fields: string[] = [];
  if (found.some((account) => account.email === email)) fields.push('email');
  if (reservedUsernames.includes(username) || found.some((account) => account.username === username)) fields.push('username');

  if (fields.length) throw new ApiError('taken', { fields });
}
