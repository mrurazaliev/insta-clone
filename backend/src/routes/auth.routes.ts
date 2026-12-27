import { Router } from 'express';
import { login, logout, register } from '../controllers/auth.controller.js';
import { deleteBrowserAccount, getBrowserAccounts, postBrowserAccount, switchAccount } from '../controllers/browser-account.controller.js';
import { postNewPassword, postReset } from '../controllers/passwordReset.controller.js';
import type { Limits } from '../middlewares/limits.js';

// for guests
export function openAuthRouter(limits: Limits) {
  const router = Router();
  router.post('/register', register(limits)); // POST /api/auth/register
  router.post('/login', login(limits)); // POST /api/auth/login
  router.post('/reset', postReset(limits)); // POST /api/auth/reset
  router.post('/reset/new', postNewPassword(limits)); // POST /api/auth/reset/new
  return router;
}

// needs login
export function closedAuthRouter(limits: Limits) {
  const router = Router();
  router.post('/logout', logout); // POST /api/auth/logout
  router.get('/accounts', getBrowserAccounts); // GET /api/auth/accounts
  router.post('/accounts', postBrowserAccount(limits)); // POST /api/auth/accounts
  router.post('/switch', switchAccount); // POST /api/auth/switch
  router.delete('/accounts/:username', deleteBrowserAccount); // DELETE /api/auth/accounts/:username
  return router;
}
