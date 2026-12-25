import { Router } from 'express';
import { getChanges, getChat, getChats, getNews, getPeople, postMessage, putRead } from '../controllers/chat.controller.js';
import type { Limits } from '../middlewares/limits.js';

export function chatRouter({ messagesPerAddress, messagesPerAccount }: Limits) {
  const router = Router();

  router.get('/', getChats); // GET /api/chats
  router.get('/news', getNews); // GET /api/chats/news
  router.get('/people', getPeople); // GET /api/chats/people?text=…
  router.get('/with/:username', getChat); // GET /api/chats/with/…
  router.get('/with/:username/changes', getChanges); // GET /api/chats/with/…/changes
  router.put('/with/:username/read', putRead); // PUT /api/chats/with/…/read
  router.post('/with/:username/messages', messagesPerAddress, messagesPerAccount, postMessage); // POST /api/chats/with/…/messages

  return router;
}
