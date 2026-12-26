import { Router } from 'express';
import {
  deleteHighlightStory,
  getHighlight,
  getHighlights,
  patchHighlight,
  postHighlight,
  postHighlightStory,
  removeHighlight,
} from '../controllers/highlight.controller.js';

const router = Router();

router.get('/', getHighlights); // GET /api/highlights?author=…&after=…
router.post('/', postHighlight); // POST /api/highlights
router.get('/:id', getHighlight); // GET /api/highlights/:id?after=…
router.patch('/:id', patchHighlight); // PATCH /api/highlights/:id
router.delete('/:id', removeHighlight); // DELETE /api/highlights/:id
router.post('/:id/stories', postHighlightStory); // POST /api/highlights/:id/stories
router.delete('/:id/stories/:storyId', deleteHighlightStory); // DELETE /api/highlights/:id/stories/:storyId

export default router;
