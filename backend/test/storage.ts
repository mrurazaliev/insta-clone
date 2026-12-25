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
    // what a test wants to happen while a file is being deleted
    beforeDelete: async () => {},
  };

  const server = createServer(async (req, res) => {
    const key = new URL(req.url!, 'http://storage').pathname.replace('/files/', '');
    const parts: Buffer[] = [];
    for await (const part of req) parts.push(part as Buffer);

    if (storage.refuses) {
      const error = `<Error><Code>InvalidAccessKeyId</Code><Message>No such key</Message><AWSAccessKeyId>${accessKey}</AWSAccessKeyId></Error>`;
      return res.writeHead(403, { 'Content-Type': 'application/xml' }).end(error);
    }
    if (req.method === 'PUT') {
      const { 'content-type': type = '', 'cache-control': cacheControl = '' } = req.headers;
      files.set(key, { body: Buffer.concat(parts), type, cacheControl });
      return res.end();
    }
    if (req.method === 'DELETE') {
      await storage.beforeDelete();
      files.delete(key);
      return res.writeHead(204).end();
    }
    const file = files.get(key);
    if (!file) return res.writeHead(404).end();
    res.writeHead(200, { 'Content-Type': file.type, 'Cache-Control': file.cacheControl }).end(file.body);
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
