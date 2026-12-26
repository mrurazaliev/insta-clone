import { Router } from 'express';
import { getCommented, getLiked } from '../controllers/activity.controller.js';

const router = Router();

router.get('/likes', getLiked); // GET /api/activity/likes?after=…
router.get('/comments', getCommented); // GET /api/activity/comments?after=…

export default router;
