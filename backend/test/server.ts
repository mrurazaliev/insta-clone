import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createApp } from '../src/app.js';

const servers: Server[] = [];

// One listening server and fetch, which reuses the connection: for tests with hundreds of requests.
// (A new connection per request crashed Node on Windows.)
export async function startServer() {
  const server = createApp().listen(0, '127.0.0.1');
  servers.push(server);
  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address() as AddressInfo;

  return async (path: string, headers: Record<string, string> = {}) => {
    const res = await fetch(`http://127.0.0.1:${port}${path}`, { headers });
    return { status: res.status, body: (await res.json()) as unknown };
  };
}

export function stopServers() {
  servers.splice(0).forEach((server) => {
    server.closeAllConnections();
    server.close();
  });
}
