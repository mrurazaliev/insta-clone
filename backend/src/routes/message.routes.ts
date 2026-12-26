import { Router } from 'express';
import { deleteMessage, deleteReaction, getMessage, putReaction } from '../controllers/message.controller.js';
import type { Limits } from '../middlewares/limits.js';

export function messageRouter({ reactionsPerAddress, reactionsPerAccount }: Limits) {
  const router = Router();

  router.get('/:id', getMessage); // GET /api/messages/…
  router.delete('/:id', deleteMessage); // DELETE /api/messages/…
  router
    .route('/:id/reaction')
    .all(reactionsPerAddress, reactionsPerAccount)
    .put(putReaction) // PUT /api/messages/…/reaction
    .delete(deleteReaction); // DELETE /api/messages/…/reaction

  return router;
}
