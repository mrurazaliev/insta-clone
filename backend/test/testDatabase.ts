// Tests write to their own database: the name of the working one plus "_test".
export function testDatabaseUrl() {
  try {
    process.loadEnvFile();
  } catch {
    // no .env: the variable comes from outside
  }

  const url = new URL(process.env.DATABASE_URL ?? 'postgresql://user:password@localhost:5432/insta_clone');
  if (!url.pathname.endsWith('_test')) url.pathname += '_test';
  return url.href;
}
