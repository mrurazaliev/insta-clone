import { Router } from 'express';
import { postPost } from '../controllers/post.controller.js';

const router = Router();

router.post('/', postPost); // POST /api/posts

export default router;
