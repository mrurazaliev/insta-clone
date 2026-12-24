import { publicFields } from '../lib/publicFields.js';
import { prisma } from '../prisma.js';
import type { AccountInput } from '../validation/account.schema.js';

export function updateAccount(id: string, data: AccountInput) {
  return prisma.account.update({ where: { id }, data, select: publicFields });
}
