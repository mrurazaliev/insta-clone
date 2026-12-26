import { Router } from 'express';
import { getUsernames } from '../controllers/username.controller.js';

const router = Router();

router.get('/', getUsernames); // GET /api/usernames?start=…&without=…

export default router;
