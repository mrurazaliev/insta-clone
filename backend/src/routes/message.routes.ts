import { Router } from 'express';
import { getMessage } from '../controllers/message.controller.js';

const router = Router();

router.get('/:id', getMessage); // GET /api/messages/…

export default router;
