import type { RequestHandler } from 'express';
import { pino } from 'pino';

const env = process.env.NODE_ENV;

export const logger = pino({
  level: env === 'test' ? 'silent' : 'info',
  // PostgreSQL puts the whole row here: a caption, an email
  redact: ['err.meta.driverAdapterError.cause.detail'],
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
  });

  next();
};
