import { Router } from 'express';
import { getNote, getNotes, getSongs, putNote, removeNote } from '../controllers/note.controller.js';
import type { Limits } from '../middlewares/limits.js';

export function noteRouter({ notesPerAccount }: Limits) {
  const router = Router();

  router.get('/', getNotes); // GET /api/notes
  router.put('/', notesPerAccount, putNote); // PUT /api/notes
  router.delete('/', removeNote); // DELETE /api/notes
  router.get('/:username', getNote); // GET /api/notes/anna

  return router;
}

export const songRouter = Router();
songRouter.get('/', getSongs); // GET /api/songs
