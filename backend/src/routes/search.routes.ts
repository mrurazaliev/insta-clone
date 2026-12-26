import { Router } from 'express';
import { getPeople } from '../controllers/search.controller.js';

const router = Router();

router.get('/', getPeople); // GET /api/search?text=…

export default router;
