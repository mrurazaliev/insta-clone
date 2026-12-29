import { Router } from 'express';
import { postChatVoice } from '../controllers/chatVoice.controller.js';
import { ApiError } from '../middlewares/errors.js';
import { withFile } from '../middlewares/fileBody.js';

const router = Router();

router.post('/', withFile(postChatVoice, () => new ApiError('voice_rejected'))); // POST /api/chat-voices

export default router;
