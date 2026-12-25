import { Router } from 'express';
import { getMyProfile, getProfile, patchProfile } from '../controllers/profile.controller.js';

const router = Router();

router.get('/', getMyProfile); // GET /api/profiles
router.get('/:username', getProfile); // GET /api/profiles/anna
router.patch('/', patchProfile); // PATCH /api/profiles

export default router;