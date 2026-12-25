import { Router } from 'express';
import { postMessage } from '../controllers/chat.controller.js';
import type { Limits } from '../middlewares/limits.js';

export function chatRouter({ messagesPerAddress, messagesPerAccount }: Limits) {
  const router = Router();

  router.post('/with/:username/messages', messagesPerAddress, messagesPerAccount, postMessage); // POST /api/chats/with/…/messages

  return router;
}
