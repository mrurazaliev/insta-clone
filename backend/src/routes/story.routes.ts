import { Router } from 'express';
import { postStory } from '../controllers/story.controller.js';

const router = Router();

router.post('/', postStory); // POST /api/stories

export default router;
