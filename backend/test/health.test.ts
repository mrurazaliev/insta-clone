import type { Express } from 'express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { getAccount, signUp, unknownSession } from './helpers.js';
import { createTcpProxy } from './tcpProxy.js';

try {
  process.loadEnvFile();
} catch {
  // no .env: only the "database is down" tests can pass
}

const real = new URL(process.env.DATABASE_URL ?? 'postgresql://user:password@localhost:5432/insta_clone');
const proxy = createTcpProxy({ host: real.hostname, port: Number(real.port) || 5432 });
let app: Express;
let session = unknownSession;

beforeAll(async () => {
  // reserve a port, then start with the database down
  await proxy.up();
  await proxy.down();

  const url = new URL(real);
  url.hostname = '127.0.0.1';
  url.port = String(proxy.port());
  process.env.DATABASE_URL = url.href;

  // imported here so that it reads the address above
  const { createApp } = await import('../src/app.js');
  app = createApp();
});

afterAll(() => proxy.down());

async function expectUnavailable() {
  const res = await getAccount(app, session);

  expect(res.status).toBe(503);
  expect(res.body).toEqual({ code: 'service_unavailable', message: 'Service unavailable' });
}

describe('the database goes away and comes back', () => {
  it('[003-AC24] the health check says that the server has started, without the database', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
  });

  it('[001-AC30] answers 503 when the database is down from the start', async () => {
    await expectUnavailable();
  });

  it('[001-AC31] answers as usual when the database appears, without a restart', async () => {
    await proxy.up();

    session = (await signUp(app)).cookie;

    expect((await getAccount(app, session)).status).toBe(200);
  });

  it('[001-AC30] answers 503 when the database is cut off while working', async () => {
    await proxy.down();

    await expectUnavailable();
  });

  it('[001-AC31] answers as usual when the connection is back', async () => {
    await proxy.up();

    expect((await getAccount(app, session)).status).toBe(200);
  });
});
