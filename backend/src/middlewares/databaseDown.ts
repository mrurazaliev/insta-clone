// Prisma and its PostgreSQL adapter report a lost database in several ways.

const codes = new Set(['P1000', 'P1001', 'P1002', 'P1003', 'P1008', 'P1017', 'P2024']);

// the network's own codes: the adapter passes some of them on as they are
const networkCodes = new Set([
  'ECONNREFUSED',
  'ECONNRESET',
  'EHOSTUNREACH',
  'ENETUNREACH',
  'ENOTFOUND',
  'ETIMEDOUT',
  'EAI_AGAIN',
]);

const kinds = new Set([
  'DatabaseNotReachable',
  'DatabaseDoesNotExist',
  'DatabaseAccessDenied',
  'AuthenticationFailed',
  'ConnectionClosed',
  'SocketTimeout',
  'TlsConnectionError',
  'TooManyConnections',
]);

type PrismaLikeError = {
  code?: string;
  errorCode?: string;
  message?: string;
  meta?: { driverAdapterError?: { cause?: { kind?: string; originalCode?: string } } };
};

export function isDatabaseDown(err: unknown): boolean {
  const { code, errorCode, message, meta } = (err ?? {}) as PrismaLikeError;
  const cause = meta?.driverAdapterError?.cause;

  return (
    codes.has(code ?? '') ||
    codes.has(errorCode ?? '') ||
    networkCodes.has(code ?? '') ||
    kinds.has(cause?.kind ?? '') ||
    // the server is shutting down
    (cause?.originalCode ?? '').startsWith('57P') ||
    /connection terminated|timeout exceeded when trying to connect/i.test(message ?? '')
  );
}
