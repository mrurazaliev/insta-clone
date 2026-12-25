import { Router } from 'express';
import { postChatPhoto } from '../controllers/chatPhoto.controller.js';
import { withFile } from '../middlewares/fileBody.js';

const router = Router();

router.post('/', withFile(postChatPhoto)); // POST /api/chat-photos

export default router;
