import { Router } from 'express';
import { getReels, postReel } from '../controllers/reel.controller.js';

const router = Router();

router.get('/', getReels); // GET /api/reels?after=…
router.post('/', postReel); // POST /api/reels

export default router;
