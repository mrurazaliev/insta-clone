import { Router } from 'express';
import { postChatVoice } from '../controllers/chatVoice.controller.js';
import { withFile } from '../middlewares/fileBody.js';

const router = Router();

router.post('/', withFile(postChatVoice)); // POST /api/chat-voices

export default router;
