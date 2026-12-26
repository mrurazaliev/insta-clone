import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkPlace } from '../demo/checkPlace.js';
import { password } from '../demo/people.js';

const here = {
  DATABASE_URL: 'postgresql://postgres:secret@localhost:5432/insta_clone',
  AWS_ENDPOINT_URL_S3: 'http://127.0.0.1:4102',
};

describe('[020-AC9] where the demo data may go', () => {
  it('the database and the storage of this computer are fine, with the password of the script', () => {
    expect(checkPlace(here)).toBe(password);
  });

  it.each([
    ['another database', { DATABASE_URL: 'postgresql://owner:secret@db.example.com/insta_clone' }, 'DATABASE_URL'],
    ['a database hidden behind localhost', { DATABASE_URL: `${here.DATABASE_URL}?host=db.example.com` }, 'DATABASE_URL'],
    ['no database', { DATABASE_URL: undefined }, 'DATABASE_URL'],
    ['another storage', { AWS_ENDPOINT_URL_S3: 'https://br-other.storage.example.com' }, 'insta-clone-dev'],
    ['no storage', { AWS_ENDPOINT_URL_S3: undefined }, 'insta-clone-dev'],
  ])('refuses %s and keeps the password to itself', (_name, changes, reason) => {
    const check = () => checkPlace({ ...here, ...changes });

    expect(check).toThrow(reason);
    expect(check).not.toThrow('secret');
  });
});

// what the published server has
const published = {
  NODE_ENV: 'production',
  DATABASE_URL: 'postgresql://owner:secret@db.example.com/insta_clone',
  AWS_ENDPOINT_URL_S3: 'https://br-other.storage.example.com',
  DEMO_PASSWORD: 'made by Render',
};

describe('the published site', () => {
  it('[020-AC10] takes the demo people with a password of its own', () => {
    expect(checkPlace(published)).toBe('made by Render');
  });

  it.each([
    ['no password', undefined],
    ['an empty one', ''],
    ['the one everybody can read in the script', password],
  ])('[020-AC11] refuses %s', (_name, DEMO_PASSWORD) => {
    expect(() => checkPlace({ ...published, DEMO_PASSWORD })).toThrow('DEMO_PASSWORD');
  });

  it.each([
    ['there is no password', { DEMO_PASSWORD: '' }, 'DEMO_PASSWORD'],
    ['the database does not answer', { DATABASE_URL: 'postgresql://owner:secret@127.0.0.1:1/insta_clone' }, 'Demo data was not added'],
  ])('[020-AC12] when %s, the command says why without secrets', (_name, changes, reason) => {
    const env = { ...process.env, ...published, ...changes };
    const { status, stdout, stderr } = spawnSync(process.execPath, ['--import', 'tsx', 'demo/run.ts'], { env, encoding: 'utf8' });

    expect(status).toBe(1);
    expect(stderr).toContain(reason);
    expect(stdout + stderr).not.toMatch(/secret|made by Render/);
  });

  it('[020-AC12] is published also when the command fails or never ends', () => {
    const settings = readFileSync(new URL('../../render.yaml', import.meta.url), 'utf8');

    expect(settings).toMatch(/buildCommand: .* && npm run migrate && \(timeout \d+ npm run demo \|\| echo .*\)$/m);
  });
});
