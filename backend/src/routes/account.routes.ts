import { Router } from 'express';
import { getAccount } from '../controllers/account.controller.js';

const router = Router();

router.get('/', getAccount); // GET /api/account

export default router;
