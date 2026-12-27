import { Router } from 'express';
import { postProblem } from '../controllers/problem.controller.js';

const router = Router();

router.post('/', postProblem); // POST /api/problems

export default router;
