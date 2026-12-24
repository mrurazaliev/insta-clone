import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';

const app = createApp();

// a request that changes something, with the headers a browser would send
function send(headers: Record<string, string>, method: 'post' | 'patch' | 'put' | 'delete' = 'post') {
  return request(app)[method]('/api/auth/logout').set(headers);
}

const own = { Host: 'backend:4000', 'X-Forwarded-Host': 'insta.test' };

describe('[002-AC53] a change asked from another site is refused', () => {
  it.each([
    ['another site', { 'Sec-Fetch-Site': 'cross-site' }],
    ['another subdomain', { 'Sec-Fetch-Site': 'same-site' }],
    ['another site, old browser', { ...own, Origin: 'https://evil.test' }],
    ['a hidden origin', { ...own, Origin: 'null' }],
  ])('refuses %s', async (_name, headers) => {
    for (const method of ['post', 'patch', 'put', 'delete'] as const) {
      const res = await send(headers as Record<string, string>, method);

      expect(res.status).toBe(403);
      expect(res.body).toEqual({ code: 'forbidden', message: 'Forbidden' });
    }
  });

  it.each([
    ['our own page', { 'Sec-Fetch-Site': 'same-origin' }],
    ['the address bar', { 'Sec-Fetch-Site': 'none' }],
    ['our own page, old browser', { ...own, Origin: 'https://insta.test' }],
    ['not a browser', {}],
  ])('lets through %s', async (_name, headers) => {
    expect((await send(headers as Record<string, string>)).status).not.toBe(403);
  });

  it('does not stop a read from another site', async () => {
    const res = await request(app).get('/api/anything').set('Sec-Fetch-Site', 'cross-site');

    expect(res.status).not.toBe(403);
  });
});

it('answers are never kept by the browser', async () => {
  const res = await request(app).get('/api/anything');

  expect(res.headers['cache-control']).toBe('no-store');
});
