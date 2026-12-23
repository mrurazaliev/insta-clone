import express from 'express';
import { errorHandler, notFound } from './middlewares/errors.js';
import { requestLogger } from './middlewares/logger.js';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.use(requestLogger);
  // every body is JSON and at most 100 KB, whatever the request calls it
  app.use(express.json({ limit: '100kb', type: () => true }));

  // These two must come AFTER all routes
  app.use(notFound);
  app.use(errorHandler);

  return app;
}
