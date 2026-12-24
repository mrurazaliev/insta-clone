import type { Prisma } from '../generated/prisma/client.js';
import { prisma } from '../prisma.js';

// Requests of one account go one after another here, so many at once cannot pass a limit
// that is counted in the database (ADR-0013). Everything in `work` is saved together or not at all.
export function lockAccount<T>(id: string, work: (tx: Prisma.TransactionClient) => Promise<T>) {
  return prisma.$transaction(
    async (tx) => {
      await tx.$queryRaw`SELECT 1 FROM "Account" WHERE id = ${id} FOR NO KEY UPDATE`;
      return work(tx);
    },
    // many requests at once wait for their turn, but not longer than the site waits for an answer
    { maxWait: 8_000, timeout: 8_000 },
  );
}
