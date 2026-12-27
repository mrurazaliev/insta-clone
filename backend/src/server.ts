import { createApp } from './app.js';
import { logger } from './middlewares/logger.js';
import { sweepCalls } from './services/call.service.js';
import { deleteUnusedChatPhotos } from './services/chatPhoto.service.js';
import { deleteUnusedChatVoices } from './services/chatVoice.service.js';
import { cleanInstants } from './services/instant.service.js';
import { cleanNotes } from './services/note.service.js';
import { deleteUnusedPhotos } from './services/photo.service.js';
import { deleteUnusedReelFiles } from './services/reelFile.service.js';
import { deleteUnusedStoryFiles } from './services/storyFile.service.js';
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
  keepCleaning(deleteUnusedPhotos);
  keepCleaning(deleteUnusedStoryFiles);
  keepCleaning(deleteUnusedReelFiles);
  keepCleaning(deleteUnusedChatPhotos);
  keepCleaning(deleteUnusedChatVoices);
  keepCleaning(cleanInstants);
  keepCleaning(cleanNotes);
  setInterval(sweepCalls, 1000);
});

// The free server sleeps when nobody comes, so it cleans when it starts too, not only every hour.
function keepCleaning(clean: () => Promise<void>) {
  const run = () => clean().catch((err) => logger.error(err, 'Unused files were not deleted'));
  void run();
  setInterval(run, 60 * 60_000);
}
