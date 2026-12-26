import { Router } from 'express';
import {
  getArchivePost,
  getArchivePosts,
  getArchiveReel,
  getArchiveReels,
  getArchiveStories,
  getArchiveStory,
} from '../controllers/archive.controller.js';

const router = Router();

router.get('/stories', getArchiveStories); // GET /api/archive/stories?after=…
router.get('/posts', getArchivePosts); // GET /api/archive/posts?after=…
router.get('/reels', getArchiveReels); // GET /api/archive/reels?after=…
router.get('/stories/:id', getArchiveStory); // GET /api/archive/stories/:id
router.get('/posts/:id', getArchivePost); // GET /api/archive/posts/:id
router.get('/reels/:id', getArchiveReel); // GET /api/archive/reels/:id

export default router;
