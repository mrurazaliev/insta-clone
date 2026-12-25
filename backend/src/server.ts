import { createApp } from './app.js';
import { logger } from './middlewares/logger.js';
import { keepDeletingUnusedPhotos } from './services/photo.service.js';
import { missingSettings } from './settings.js';

const missing = missingSettings();
if (missing.length > 0) {
  logger.fatal(`The server cannot start without these settings: ${missing.join(', ')}`);
  process.exit(1);
}

const port = Number(process.env.PORT) || 4000;

createApp().listen(port, (error) => {
  if (error) throw error;
  logger.info(`API on http://localhost:${port}`);
  keepDeletingUnusedPhotos();
});
