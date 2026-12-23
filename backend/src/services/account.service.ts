import { prisma } from '../prisma.js';
import type { AccountInput } from '../validation/account.schema.js';

export function updateAccount(id: string, data: AccountInput) {
  return prisma.account.update({ where: { id }, data, select: { id: true, username: true, locale: true, theme: true } });
}
