import { Router } from 'express';
import { deleteCall, getCall, postAnswer, postCall } from '../controllers/call.controller.js';
import type { Limits } from '../middlewares/limits.js';

export function callRouter({ callsPerAddress, callsPerAccount }: Limits) {
  const router = Router();

  router.post('/', callsPerAddress, callsPerAccount, postCall); // POST /api/calls
  router.get('/:id', getCall); // GET /api/calls/…
  router.post('/:id/answer', postAnswer); // POST /api/calls/…/answer
  router.delete('/:id', deleteCall); // DELETE /api/calls/…

  return router;
}
