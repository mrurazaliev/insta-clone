import { Router } from 'express';
import { postPhoto } from '../controllers/photo.controller.js';
import { withFile } from '../middlewares/fileBody.js';

const router = Router();

router.post('/', withFile(postPhoto)); // POST /api/photos?shape=square

export default router;
