import { Router } from 'express';
import { getChanges, getChat, getChats, getNews, postAccept, postDecline, postMessage, putRead } from '../controllers/chat.controller.js';
import type { Limits } from '../middlewares/limits.js';

export function chatRouter({ messagesPerAddress, messagesPerAccount }: Limits) {
  const router = Router();

  router.get('/', getChats); // GET /api/chats
  router.get('/news', getNews); // GET /api/chats/news
  router.get('/with/:username', getChat); // GET /api/chats/with/…
  router.get('/with/:username/changes', getChanges); // GET /api/chats/with/…/changes
  router.put('/with/:username/read', putRead); // PUT /api/chats/with/…/read
  router.post('/with/:username/accept', postAccept); // POST /api/chats/with/…/accept
  router.post('/with/:username/decline', postDecline); // POST /api/chats/with/…/decline
  router.post('/with/:username/messages', messagesPerAddress, messagesPerAccount, postMessage); // POST /api/chats/with/…/messages

  return router;
}
