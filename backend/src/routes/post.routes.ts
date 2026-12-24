import { Router } from 'express';
import { getPost, postPost } from '../controllers/post.controller.js';

const router = Router();

router.post('/', postPost); // POST /api/posts
router.get('/:id', getPost); // GET /api/posts/:id

export default router;
