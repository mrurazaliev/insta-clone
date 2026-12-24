import type { RequestHandler } from 'express';
import { pino } from 'pino';
import { sha256 } from '../lib/sha256.js';

const env = process.env.NODE_ENV;

export const logger = pino({
  level: env === 'test' ? 'silent' : 'info',
  // readable lines on the developer's computer, JSON on the server
  transport: env === 'production' || env === 'test' ? undefined : { target: 'pino-pretty' },
});

export const requestLogger: RequestHandler = (req, res, next) => {
  const start = Date.now();

  res.on('finish', () => {
    // without the query string: it may carry secrets
    const url = req.originalUrl.split('?')[0];
    // how many addresses came, never which ones: TRUST_PROXY is chosen by this number (ADR-0009)
    const addresses = req.get('x-forwarded-for')?.split(',').length ?? 0;
    logger.info(`${req.method} ${url} ${res.statusCode} ${Date.now() - start}ms, addresses: ${addresses}`);

    // TEMPORARY (003-AC25), removed with the next push. The caller sends the hash of its own address; the log says
    // on which places from the right that address stands, and never writes an address.
    const probe = req.get('x-probe');
    if (probe) {
      const isProbe = (address: string) => sha256(address.trim().replace(/^::ffff:/, '')) === probe;
      const isPrivate = (address: string) => /^(::ffff:)?(10\.|127\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(address.trim());
      const places = (req.get('x-forwarded-for') ?? '').split(',').reverse();
      const kinds = places.map((address, i) => `${i + 1}:${isProbe(address) ? 'CALLER' : isPrivate(address) ? 'private' : 'public'}`);
      logger.info(`probe ${kinds.join(' ')}, req.ip is the caller: ${isProbe(req.ip ?? '')}`);
    }
  });

  next();
};
