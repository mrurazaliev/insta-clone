import { Router } from 'express';
import { getSaved } from '../controllers/save.controller.js';

const router = Router();

router.get('/', getSaved); // GET /api/saved?after=…

export default router;
