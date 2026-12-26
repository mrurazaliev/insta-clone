import { describe, expect, it } from 'vitest';
import { checkPlace } from '../demo/checkPlace.js';

const here = {
  DATABASE_URL: 'postgresql://postgres:secret@localhost:5432/insta_clone',
  AWS_ENDPOINT_URL_S3: 'http://127.0.0.1:4102',
};

describe('[020-AC9] where the demo data may go', () => {
  it('the database and the storage of this computer are fine', () => {
    expect(() => checkPlace(here)).not.toThrow();
  });

  it.each([
    ['another database', { DATABASE_URL: 'postgresql://owner:secret@db.example.com/insta_clone' }, 'DATABASE_URL'],
    ['a database hidden behind localhost', { DATABASE_URL: `${here.DATABASE_URL}?host=db.example.com` }, 'DATABASE_URL'],
    ['no database', { DATABASE_URL: undefined }, 'DATABASE_URL'],
    ['another storage', { AWS_ENDPOINT_URL_S3: 'https://br-other.storage.example.com' }, 'insta-clone-dev'],
    ['no storage', { AWS_ENDPOINT_URL_S3: undefined }, 'insta-clone-dev'],
    ['the published server', { NODE_ENV: 'production' }, 'published'],
  ])('refuses %s and keeps the password to itself', (_name, changes, reason) => {
    const check = () => checkPlace({ ...here, ...changes });

    expect(check).toThrow(reason);
    expect(check).not.toThrow('secret');
  });
});
