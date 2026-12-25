import { Router } from 'express';
import { getLinks, getStories, postStory } from '../controllers/story.controller.js';

const router = Router();

router.post('/', postStory); // POST /api/stories
router.get('/', getStories); // GET /api/stories?author=…
router.get('/:id/links', getLinks); // GET /api/stories/:id/links

export default router;
