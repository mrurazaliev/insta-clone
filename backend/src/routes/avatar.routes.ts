import { Router } from 'express';
import { putAvatar } from '../controllers/profile.controller.js';
import { withFile } from '../middlewares/fileBody.js';

const router = Router();

router.put('/', withFile(putAvatar)); // PUT /api/avatar

export default router;