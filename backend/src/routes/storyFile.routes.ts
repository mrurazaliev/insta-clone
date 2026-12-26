import { Router } from 'express';
import { postStoryFile } from '../controllers/storyFile.controller.js';
import { withFile } from '../middlewares/fileBody.js';

const router = Router();

router.post('/', withFile(postStoryFile)); // POST /api/story-files?kind=photo or video

export default router;
