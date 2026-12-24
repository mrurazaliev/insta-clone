import { Router } from 'express';
import { getAccount, patchAccount } from '../controllers/account.controller.js';

const router = Router();

router.get('/', getAccount); // GET /api/account
router.patch('/', patchAccount); // PATCH /api/account

export default router;
