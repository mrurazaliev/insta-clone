import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

type StoredFile = { body: Buffer; type: string; cacheControl: string };

// A file storage in memory, on this computer. It does not check signatures: files.test.ts does that on the real one.
// Start it before the server is imported: the address goes into the settings the server reads.
export async function startStorage(port = 0) {
  const files = new Map<string, StoredFile>();
  const storage = {
    files,
    refuses: false,
    refused: 0,
    // what a test wants to happen while a file is being deleted
    beforeDelete: async () => {},
    // what the browser tests ask for past the site (e2eServer.ts)
    onPost: undefined as ((key: string) => PromiseLike<unknown>) | undefined,
  };

  const server = createServer(async (req, res) => {
    const key = new URL(req.url!, 'http://storage').pathname.replace('/files/', '');
    const parts: Buffer[] = [];
    for await (const part of req) parts.push(part as Buffer);

    if (storage.refuses) {
      storage.refused++;
      const error = `<Error><Code>InvalidAccessKeyId</Code><Message>No such key</Message><AWSAccessKeyId>${accessKey}</AWSAccessKeyId></Error>`;
      return res.writeHead(403, { 'Content-Type': 'application/xml' }).end(error);
    }
    if (req.method === 'PUT') {
      const { 'content-type': type = '', 'cache-control': cacheControl = '' } = req.headers;
      files.set(key, { body: Buffer.concat(parts), type, cacheControl });
      return res.end();
    }
    if (req.method === 'POST') {
      await storage.onPost?.(key);
      return res.writeHead(204).end();
    }
    if (req.method === 'DELETE') {
      await storage.beforeDelete();
      files.delete(key);
      return res.writeHead(204).end();
    }
    const file = files.get(key);
    if (!file) return res.writeHead(404).end();
    const headers = { 'Content-Type': file.type, 'Cache-Control': file.cacheControl, 'Accept-Ranges': 'bytes' };
    // players ask for parts of a video
    const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? '');
    if (!range) return res.writeHead(200, headers).end(file.body);

    const [start, size] = [Number(range[1]), file.body.length];
    const end = Math.min(Number(range[2] || size), size - 1);
    if (start > end) return res.writeHead(416, { 'Content-Range': `bytes */${size}` }).end();
    res.writeHead(206, { ...headers, 'Content-Range': `bytes ${start}-${end}/${size}` }).end(file.body.subarray(start, end + 1));
  });

  await new Promise<void>((resolve) => server.listen(port, '127.0.0.1', resolve));
  // it must not keep the tests running
  server.unref();
  process.env.AWS_ENDPOINT_URL_S3 = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  process.env.AWS_REGION = 'eu-central-1';
  process.env.AWS_ACCESS_KEY_ID = accessKey;
  process.env.AWS_SECRET_ACCESS_KEY = 'nothing';

  return storage;
}

export const accessKey = 'the-key-of-the-test-storage';
