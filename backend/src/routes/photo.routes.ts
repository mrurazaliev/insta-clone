import { Router } from 'express';
import { postPhoto } from '../controllers/photo.controller.js';
import { withPhoto } from '../middlewares/photoBody.js';

const router = Router();

router.post('/', withPhoto(postPhoto)); // POST /api/photos?shape=square

export default router;
