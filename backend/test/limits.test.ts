import type { Server } from 'node:http';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';

const perAddress = 600;

const servers: Server[] = [];

// one listening server for hundreds of requests
function start() {
  const server = createApp().listen(0);
  servers.push(server);
  return server;
}

async function sendMany(app: Server, count: number, headers: (i: number) => string) {
  const statuses: number[] = [];
  for (let i = 0; i < count; i++) {
    statuses.push((await request(app).get('/api/anything').set('X-Forwarded-For', headers(i))).status);
  }
  return statuses;
}

afterEach(() => {
  vi.unstubAllEnvs();
  servers.splice(0).forEach((server) => server.close());
});

describe('[002-AC65] no more than 600 requests a minute from one address', () => {
  it('answers «too many requests» to the 601st', async () => {
    vi.stubEnv('TRUST_PROXY', '1');
    const app = start();

    const first = await sendMany(app, perAddress, () => '1.1.1.1');
    const extra = await request(app).get('/api/anything').set('X-Forwarded-For', '1.1.1.1');
    const other = await request(app).get('/api/anything').set('X-Forwarded-For', '2.2.2.2');

    expect(first).not.toContain(429);
    expect(extra.status).toBe(429);
    expect(extra.body).toEqual({ code: 'too_many_requests', message: 'Too many requests' });
    expect(other.status).not.toBe(429);
  }, 60_000);
});

describe('[002-AC62] an address written by the sender is not believed', () => {
  it('ignores the header when there is no trusted proxy', async () => {
    const app = start();

    const statuses = await sendMany(app, perAddress + 1, (i) => `10.0.${i >> 8}.${i & 255}`);

    expect(statuses.at(-1)).toBe(429);
  }, 60_000);

  it('believes only what the trusted proxy added', async () => {
    vi.stubEnv('TRUST_PROXY', '1');
    const app = start();

    // the sender writes something new each time, the proxy adds the same real address
    const statuses = await sendMany(app, perAddress + 1, (i) => `10.0.${i >> 8}.${i & 255}, 3.3.3.3`);

    expect(statuses.at(-1)).toBe(429);
  }, 60_000);
});
