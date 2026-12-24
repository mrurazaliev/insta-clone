import { Router } from 'express';
import { getProfile, patchProfile } from '../controllers/profile.controller.js';

const router = Router();

router.get('/:username', getProfile); // GET /api/profiles/anna
router.patch('/', patchProfile); // PATCH /api/profiles

export default router;