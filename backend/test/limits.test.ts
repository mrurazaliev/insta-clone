import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { signUp } from './helpers.js';
import { startServer, stopServers } from './server.js';

const perAddress = 600;

type Send = Awaited<ReturnType<typeof startServer>>;

async function sendMany(send: Send, count: number, forwardedFor: (i: number) => string) {
  const statuses: number[] = [];
  for (let i = 0; i < count; i++) {
    statuses.push((await send('/api/anything', { 'X-Forwarded-For': forwardedFor(i) })).status);
  }
  return statuses;
}

afterEach(() => {
  vi.unstubAllEnvs();
  stopServers();
});

describe('[002-AC65] no more than 600 requests a minute from one address', () => {
  it('answers «too many requests» to the 601st', async () => {
    vi.stubEnv('TRUST_PROXY', '1');
    const send = await startServer();

    const first = await sendMany(send, perAddress, () => '1.1.1.1');
    const extra = await send('/api/anything', { 'X-Forwarded-For': '1.1.1.1' });
    const other = await send('/api/anything', { 'X-Forwarded-For': '2.2.2.2' });

    expect(first).not.toContain(429);
    expect(extra.status).toBe(429);
    expect(extra.body).toEqual({ code: 'too_many_requests', message: 'Too many requests' });
    expect(other.status).not.toBe(429);
  }, 60_000);
});

describe('[002-AC62] an address written by the sender is not believed', () => {
  it('[003-AC26] the open health check cannot use up the requests of somebody else', async () => {
    vi.stubEnv('TRUST_PROXY', '6');
    vi.stubEnv('SITE_KEY', 'the-key-of-the-site');
    const send = await startServer();

    // past the site the hosting adds only 3 addresses, so the sender can write the one that is counted (ADR-0009)
    const forged = '7.7.7.7, 1.1.1.1, 1.1.1.1, 9.9.9.1, 9.9.9.2, 9.9.9.3';
    const checks = await Promise.all(
      Array.from({ length: perAddress + 1 }, () => send('/api/health', { 'X-Forwarded-For': forged })),
    );
    const visitor = await send('/api/anything', {
      'X-Forwarded-For': '7.7.7.7, 9.9.9.1, 9.9.9.2, 9.9.9.3, 9.9.9.4, 9.9.9.5',
      'X-Site-Key': 'the-key-of-the-site',
    });

    expect(checks.every((res) => res.status === 200)).toBe(true);
    expect(visitor.status).not.toBe(429);
  }, 60_000);

  it('ignores the header when there is no trusted proxy', async () => {
    const send = await startServer();

    const statuses = await sendMany(send, perAddress + 1, (i) => `10.0.${i >> 8}.${i & 255}`);

    expect(statuses.at(-1)).toBe(429);
  }, 60_000);

  it('believes only what the trusted proxy added', async () => {
    vi.stubEnv('TRUST_PROXY', '1');
    const send = await startServer();

    // the sender writes something new each time, the proxy adds the same real address
    const statuses = await sendMany(send, perAddress + 1, (i) => `10.0.${i >> 8}.${i & 255}, 3.3.3.3`);

    expect(statuses.at(-1)).toBe(429);
  }, 60_000);
});

describe('[002-AC64] no more than 300 requests a minute from one account', () => {
  it('answers «too many requests» to the 301st, whatever the address', async () => {
    vi.stubEnv('TRUST_PROXY', '1');
    const { cookie } = await signUp(createApp());
    const other = await signUp(createApp());
    const send = await startServer();
    const ask = (i: number, who = cookie) => send('/api/anything', { Cookie: who, 'X-Forwarded-For': `10.1.${i >> 8}.${i & 255}` });

    const statuses: number[] = [];
    for (let i = 0; i < 300; i++) statuses.push((await ask(i)).status);
    const extra = await ask(300);

    expect(statuses).not.toContain(429);
    expect([extra.status, extra.body]).toEqual([429, { code: 'too_many_requests', message: 'Too many requests' }]);
    expect((await ask(301, other.cookie)).status).toBe(404);
  }, 60_000);
});
