import { defineConfig } from 'prisma/config';

// Prisma 7 does not read .env by itself. On Render there is no file, only variables.
try {
  process.loadEnvFile();
} catch {
  // no .env file
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: { url: process.env.DATABASE_URL ?? '' },
});
