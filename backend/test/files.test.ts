import { execFile } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { promisify } from 'node:util';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { deleteFile, fileLink, saveFile } from '../src/services/file.service.js';

// These tests use the real storage of the project insta-clone-dev.
beforeAll(() => {
  if (!process.env.AWS_ENDPOINT_URL_S3) throw new Error('Add the four AWS_ lines of insta-clone-dev to backend/.env (see README.md)');
});

const text = 'a file of the tests';
const saved: string[] = [];

async function save(body = Buffer.from(text), type = 'text/plain') {
  const key = await saveFile(body, type);
  saved.push(key);
  return key;
}

afterEach(() => {
  vi.useRealTimers();
});

afterAll(() => Promise.all(saved.map(deleteFile)));

async function expectRefused(link: string | URL) {
  const res = await fetch(link);

  expect(res.status).toBeGreaterThanOrEqual(400);
  expect(res.status).toBeLessThan(500);
  expect(await res.text()).not.toContain(text);
}

it('[003-AC27] a saved file opens by its link without changes', async () => {
  const body = randomBytes(5000);

  const res = await fetch(await fileLink(await save(body, 'image/png')));

  expect(res.status).toBe(200);
  expect(res.headers.get('content-type')).toBe('image/png');
  expect(Buffer.from(await res.arrayBuffer()).equals(body)).toBe(true);
});

it('[003-AC4] a file saved by one server process opens after another one has started', async () => {
  const program = `
    const { saveFile } = await import('./src/services/file.service.ts');
    console.log(await saveFile(Buffer.from(${JSON.stringify(text)}), 'text/plain'));
  `;
  const { stdout } = await promisify(execFile)(process.execPath, ['--import', 'tsx', '--input-type=module', '--eval', program]);
  const key = stdout.trim();
  saved.push(key);

  const res = await fetch(await fileLink(key));

  expect(await res.text()).toBe(text);
});

describe('[003-AC28] a file does not open', () => {
  it('without the signature', async () => {
    const link = new URL(await fileLink(await save()));
    link.search = '';

    await expectRefused(link);
  });

  it('with a changed signature', async () => {
    const link = new URL(await fileLink(await save()));
    const signature = link.searchParams.get('X-Amz-Signature')!;
    link.searchParams.set('X-Amz-Signature', (signature.startsWith('0') ? '1' : '0') + signature.slice(1));

    await expectRefused(link);
  });

  it('with a longer time written into the link', async () => {
    const link = new URL(await fileLink(await save()));
    link.searchParams.set('X-Amz-Expires', '86400');

    await expectRefused(link);
  });

  it('by the link of another file', async () => {
    const [own, foreign] = [await save(), await save()];
    const link = await fileLink(own);
    expect(link).toContain(own);

    await expectRefused(link.replace(own, foreign));
  });
});

describe('[003-AC29] a link works for 15 minutes', () => {
  async function linkMadeMinutesAgo(minutes: number) {
    const key = await save();
    // only the clock that signs the link is moved, the storage has the real time
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() - minutes * 60_000 });
    const link = await fileLink(key);
    vi.useRealTimers();
    return link;
  }

  it('it still opens after 14 minutes', async () => {
    expect((await fetch(await linkMadeMinutesAgo(14))).status).toBe(200);
  });

  it('it does not open after 16 minutes', async () => {
    await expectRefused(await linkMadeMinutesAgo(16));
  });
});

it('[003-AC30] a deleted file does not open, even by a link that has not expired', async () => {
  const key = await save();
  const link = await fileLink(key);
  expect((await fetch(link)).status).toBe(200);

  await deleteFile(key);

  await expectRefused(link);
  await expectRefused(await fileLink(key));
});
