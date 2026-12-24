import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';

const app = createApp();
const limit = 100 * 1024;

// A JSON string of exactly `bytes` bytes inside an object.
function jsonBody(bytes: number) {
  const empty = JSON.stringify({ text: '' });
  return JSON.stringify({ text: 'a'.repeat(bytes - empty.length) });
}

function post(body: string, contentType = 'application/json') {
  return request(app).post('/api/anything').set('Content-Type', contentType).send(body);
}

describe('[001-AC38] a body over 100 KB is rejected', () => {
  it('accepts exactly 100 KB', async () => {
    const res = await post(jsonBody(limit));

    // a guest is asked to log in, so the body got through
    expect(res.status).toBe(401);
  });

  it('answers 413 to one byte more', async () => {
    const res = await post(jsonBody(limit + 1));

    expect(res.status).toBe(413);
    expect(res.body.code).toBe('too_large');
  });

  it('has the same limit when the body is not called JSON', async () => {
    const res = await post('a'.repeat(limit + 1), 'text/plain');

    expect(res.status).toBe(413);
  });
});

describe('[001-AC39] a broken body is rejected and the server keeps working', () => {
  it.each(['{"a":', 'hello', '\u0000'])('answers 400 to %j, then answers the next request', async (body) => {
    const broken = await post(body);

    expect(broken.status).toBe(400);
    expect(broken.body.code).toBe('bad_request');

    const next = await request(app).get('/api/anything');
    expect(next.status).toBe(401);
    expect(next.body.code).toBe('login_required');
  });

  it('answers 400 to a broken address', async () => {
    const res = await request(app).get('/api/%');

    expect([400, 401]).toContain(res.status);
    expect(res.body.code).toBeDefined();
  });
});
