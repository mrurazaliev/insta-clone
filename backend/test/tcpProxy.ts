import net from 'node:net';

// Stands between the server and PostgreSQL, so a test can cut the database off.
export function createTcpProxy(target: { host: string; port: number }) {
  const sockets = new Set<net.Socket>();
  let server: net.Server | undefined;
  let port = 0;

  function connect(client: net.Socket) {
    const database = net.connect(target.port, target.host);

    for (const [socket, other] of [[client, database], [database, client]] as const) {
      sockets.add(socket);
      socket.on('error', () => other.destroy());
      socket.on('close', () => {
        sockets.delete(socket);
        other.destroy();
      });
    }

    client.pipe(database).pipe(client);
  }

  async function up() {
    server = net.createServer(connect);
    await new Promise<void>((resolve) => server?.listen(port, '127.0.0.1', resolve));
    port = (server.address() as net.AddressInfo).port;
  }

  async function down() {
    const closed = new Promise((resolve) => server?.close(resolve));
    sockets.forEach((socket) => socket.destroy());
    await closed;
  }

  // the port stays the same after down() and up()
  return { up, down, port: () => port };
}
