import { Router } from 'express';
import { getPeople, getPosts } from '../controllers/search.controller.js';

const router = Router();

router.get('/', getPeople); // GET /api/search?text=…
router.get('/posts', getPosts); // GET /api/search/posts?text=…&after=…

export default router;
