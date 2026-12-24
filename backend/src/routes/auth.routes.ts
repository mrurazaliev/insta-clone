import { Router } from 'express';
import { login, logout, register } from '../controllers/auth.controller.js';
import type { Limits } from '../middlewares/limits.js';

// for guests
export function openAuthRouter(limits: Limits) {
  const router = Router();
  router.post('/register', register(limits)); // POST /api/auth/register
  router.post('/login', login(limits)); // POST /api/auth/login
  return router;
}

// needs login
export const closedAuthRouter = Router();
closedAuthRouter.post('/logout', logout); // POST /api/auth/logout
