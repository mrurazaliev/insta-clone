import { Router } from 'express';
import { getExplore } from '../controllers/explore.controller.js';

const router = Router();

router.get('/', getExplore); // GET /api/explore?after=…

export default router;
