import { createApp } from './app.js';
import { logger } from './middlewares/logger.js';

const port = Number(process.env.PORT) || 4000;

createApp().listen(port, (error) => {
  if (error) throw error;
  logger.info(`API on http://localhost:${port}`);
});
