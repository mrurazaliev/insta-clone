import { spawn } from 'node:child_process';
import { createServer, type AddressInfo } from 'node:net';
import { expect, it } from 'vitest';

// what the published server cannot work without
const settings = {
  DATABASE_URL: 'postgresql://secret-user:secret-password@localhost:1/nothing',
  SITE_KEY: 'secret-site-key',
  TRUST_PROXY: '1',
  AWS_ENDPOINT_URL_S3: 'https://secret-storage.test',
  AWS_REGION: 'secret-region',
  AWS_ACCESS_KEY_ID: 'secret-id',
  AWS_SECRET_ACCESS_KEY: 'secret-key',
};
const names = Object.keys(settings);

async function freePort() {
  const server = createServer();
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const { port } = server.address() as AddressInfo;
  await new Promise((resolve) => server.close(resolve));
  return port;
}

// Starts the server as a separate program, and stops it if it has started.
async function start(env: Record<string, string>) {
  const cleared = Object.fromEntries(names.map((name) => [name, undefined]));
  const server = spawn(process.execPath, ['--import', 'tsx', 'src/server.ts'], {
    env: { ...process.env, ...cleared, PORT: String(await freePort()), ...env },
  });
  let log = '';
  let started = false;
  for (const stream of [server.stdout, server.stderr]) {
    stream.on('data', (text) => {
      log += text;
      if (!log.includes('API on')) return;
      started = true;
      server.kill();
    });
  }

  const code = await new Promise<number | null>((resolve) => server.once('close', resolve));
  return { code, log, started };
}

it('[003-AC7] the published server does not start without its settings and names all that are missing', async () => {
  const { code, log, started } = await start({ NODE_ENV: 'production' });

  expect([code, started]).toEqual([1, false]);
  for (const name of names) expect(log).toContain(name);
});

it('[003-AC7] an empty setting is missing too, and values never get into the log', async () => {
  const { code, log } = await start({ NODE_ENV: 'production', ...settings, SITE_KEY: ' ' });

  expect(code).toBe(1);
  expect(names.filter((name) => log.includes(name))).toEqual(['SITE_KEY']);
  expect(log).not.toContain('secret-');
});

it('[003-AC7] with all settings the published server starts', async () => {
  expect((await start({ NODE_ENV: 'production', ...settings })).started).toBe(true);
});

it("on a developer's computer only the database is needed", async () => {
  expect((await start({ NODE_ENV: 'development', DATABASE_URL: settings.DATABASE_URL })).started).toBe(true);
});
