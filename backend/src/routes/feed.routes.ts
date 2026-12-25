import { Router } from 'express';
import { getFeed } from '../controllers/post.controller.js';

const router = Router();

router.get('/', getFeed); // GET /api/feed?after=…

export default router;
