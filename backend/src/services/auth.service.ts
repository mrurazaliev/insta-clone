import { Prisma } from '../generated/prisma/client.js';
import { hashPassword, unknownHash, verifyPassword } from '../lib/passwords.js';
import { ApiError } from '../middlewares/errors.js';
import { prisma } from '../prisma.js';
import type { LoginInput, RegisterInput } from '../validation/auth.schema.js';
import { reservedUsernames } from '../validation/reservedUsernames.js';

// what an answer may say about an account (R-054)
const publicFields = { id: true, username: true, locale: true, theme: true } as const;

export async function createAccount({ password, ...data }: RegisterInput) {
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

export async function checkPassword({ login, password }: LoginInput) {
  const account = await prisma.account.findUnique({
    // a username cannot hold "@"
    where: login.includes('@') ? { email: login } : { username: login },
    select: { ...publicFields, passwordHash: true },
  });
  const right = await verifyPassword(account?.passwordHash ?? (await unknownHash), password);

  if (!account || !right) throw new ApiError('wrong_credentials');
  return account;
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
