import { createServer, type AddressInfo, type Server } from 'node:net';
import express, { type Express } from 'express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { getAccount, signUp } from './helpers.js';

const unavailable = { code: 'service_unavailable', message: 'Service unavailable' };

// No feature saves files yet, so the test has its own routes in front of the real server.
async function startApp(storage: string) {
  vi.resetModules();
  vi.stubEnv('AWS_ENDPOINT_URL_S3', storage);
  vi.stubEnv('AWS_REGION', 'eu-central-1');
  vi.stubEnv('AWS_ACCESS_KEY_ID', 'nobody');
  vi.stubEnv('AWS_SECRET_ACCESS_KEY', 'nothing');
  // imported here so that they read the address above
  const { createApp } = await import('../src/app.js');
  const { errorHandler } = await import('../src/middlewares/errors.js');
  const { deleteFile, fileLink, saveFile } = await import('../src/services/file.service.js');

  const app = express();
  app.post('/test/files', async (_req, res) => res.json(await saveFile(Buffer.from('text'), 'text/plain')));
  app.delete('/test/files', async (_req, res) => res.json(await deleteFile('some-key')));
  app.get('/test/files', async (_req, res) => res.json(await fileLink('some-key')));
  app.use(createApp());
  app.use(errorHandler);
  return app;
}

afterAll(() => {
  vi.unstubAllEnvs();
});

describe('[003-AC33] the storage cannot be reached', () => {
  let app: Express;

  beforeAll(async () => {
    // nothing listens on port 1
    app = await startApp('http://127.0.0.1:1');
  });

  it.each(['post', 'delete'] as const)('a request that has to change a file (%s) gets «service unavailable»', async (method) => {
    const res = await request(app)[method]('/test/files');

    expect([res.status, res.body]).toEqual([503, unavailable]);
  });

  it('other requests are answered as usual, links to files too', async () => {
    const { res, cookie } = await signUp(app);
    const link = await request(app).get('/test/files');

    expect(res.status).toBe(201);
    expect((await getAccount(app, cookie)).status).toBe(200);
    expect([link.status, link.body]).toEqual([200, expect.stringContaining('some-key')]);
  });
});

describe('[003-AC33] the storage is silent', () => {
  let storage: Server;

  beforeAll(async () => {
    storage = createServer(() => {});
    await new Promise<void>((resolve) => storage.listen(0, '127.0.0.1', resolve));
  });

  afterAll(() => {
    storage.close();
  });

  it('the answer comes before the site stops waiting (10 seconds)', async () => {
    const app = await startApp(`http://127.0.0.1:${(storage.address() as AddressInfo).port}`);
    const start = Date.now();

    const res = await request(app).post('/test/files');

    expect([res.status, res.body]).toEqual([503, unavailable]);
    expect(Date.now() - start).toBeLessThan(9_500);
  });
});
