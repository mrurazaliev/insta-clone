import { Router } from 'express';
import { deleteFollow, getMyProfile, getProfile, patchProfile, putFollow } from '../controllers/profile.controller.js';

const router = Router();

router.get('/', getMyProfile); // GET /api/profiles
router.get('/:username', getProfile); // GET /api/profiles/anna
router.patch('/', patchProfile); // PATCH /api/profiles
router.put('/:username/follow', putFollow); // PUT /api/profiles/anna/follow
router.delete('/:username/follow', deleteFollow); // DELETE /api/profiles/anna/follow

export default router;