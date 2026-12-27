import { Router } from 'express';
import { putReport } from '../controllers/report.controller.js';
import type { Limits } from '../middlewares/limits.js';

// A person writes a report as rarely as a comment, so the limit is the same.
export function reportRouter({ commentsPerAddress, commentsPerAccount }: Limits) {
  const router = Router();
  router.put('/:id/report', commentsPerAddress, commentsPerAccount, putReport); // PUT /api/posts/:id/report
  return router;
}
