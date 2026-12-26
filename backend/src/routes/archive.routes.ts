import { Router } from 'express';
import {
  deleteArchivePost,
  deleteArchiveReel,
  deleteArchiveStory,
  getArchivePost,
  getArchivePosts,
  getArchiveReel,
  getArchiveReels,
  getArchiveStories,
  getArchiveStory,
  postRestorePost,
  postRestoreReel,
} from '../controllers/archive.controller.js';

const router = Router();

router.get('/stories', getArchiveStories); // GET /api/archive/stories?after=…
router.get('/posts', getArchivePosts); // GET /api/archive/posts?after=…
router.get('/reels', getArchiveReels); // GET /api/archive/reels?after=…
router.get('/stories/:id', getArchiveStory); // GET /api/archive/stories/:id
router.get('/posts/:id', getArchivePost); // GET /api/archive/posts/:id
router.get('/reels/:id', getArchiveReel); // GET /api/archive/reels/:id
router.post('/posts/:id/restore', postRestorePost); // POST /api/archive/posts/:id/restore
router.post('/reels/:id/restore', postRestoreReel); // POST /api/archive/reels/:id/restore
router.delete('/posts/:id', deleteArchivePost); // DELETE /api/archive/posts/:id
router.delete('/reels/:id', deleteArchiveReel); // DELETE /api/archive/reels/:id
router.delete('/stories/:id', deleteArchiveStory); // DELETE /api/archive/stories/:id

export default router;
