import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client.js';
import { logger } from './middlewares/logger.js';

const adapter = new PrismaPg(
  {
    connectionString: process.env.DATABASE_URL,
    connectionTimeoutMillis: 5_000,
  },
  // a connection that drops while idle must not crash the server
  { onPoolError: (err) => logger.error(err, 'PostgreSQL connection lost') },
);

export const prisma = new PrismaClient({
  adapter,
  // secrets and addresses leave the database only when a query asks for them by name (R-054)
  omit: { account: { passwordHash: true, email: true } },
});
