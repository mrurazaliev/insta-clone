import { Router } from 'express';
import { login, logout, register } from '../controllers/auth.controller.js';

// for guests
export const openAuthRouter = Router();
openAuthRouter.post('/register', register); // POST /api/auth/register
openAuthRouter.post('/login', login); // POST /api/auth/login

// needs login
export const closedAuthRouter = Router();
closedAuthRouter.post('/logout', logout); // POST /api/auth/logout
