import { Router } from 'express';
import { deletePost, getPost, patchPost, postPost } from '../controllers/post.controller.js';

const router = Router();

router.post('/', postPost); // POST /api/posts
router.get('/:id', getPost); // GET /api/posts/:id
router.patch('/:id', patchPost); // PATCH /api/posts/:id
router.delete('/:id', deletePost); // DELETE /api/posts/:id

export default router;
