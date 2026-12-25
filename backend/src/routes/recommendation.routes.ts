import { Router } from 'express';
import { getRecommendations } from '../controllers/recommendation.controller.js';

const router = Router();

router.get('/', getRecommendations); // GET /api/recommendations

export default router;
