import { Router } from 'express';
import { putAvatar } from '../controllers/profile.controller.js';
import { withPhoto } from '../middlewares/photoBody.js';

const router = Router();

router.put('/', withPhoto(putAvatar)); // PUT /api/avatar

export default router;