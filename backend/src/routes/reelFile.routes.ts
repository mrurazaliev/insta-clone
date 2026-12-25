import { Router } from 'express';
import { postReelFile } from '../controllers/reelFile.controller.js';
import { withFile } from '../middlewares/fileBody.js';

const router = Router();

router.post('/', withFile(postReelFile)); // POST /api/reel-files?kind=video or cover

export default router;
