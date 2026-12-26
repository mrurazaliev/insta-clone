import { Router } from 'express';
import { getTray } from '../controllers/story.controller.js';

const router = Router();

router.get('/', getTray); // GET /api/tray?after=…

export default router;
