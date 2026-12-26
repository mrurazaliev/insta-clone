import { Router } from 'express';
import { postPhoto, postPhotoVideo } from '../controllers/photo.controller.js';
import { withFile } from '../middlewares/fileBody.js';

const router = Router();

router.post('/', withFile(postPhoto)); // POST /api/photos?shape=square
router.post('/:id/video', withFile(postPhotoVideo)); // POST /api/photos/7/video

export default router;
