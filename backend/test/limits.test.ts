import { afterEach, describe, expect, it, vi } from 'vitest';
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
