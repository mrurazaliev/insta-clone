import { Router } from 'express';
import {
  deleteFollow,
  getFollowers,
  getFollowing,
  getGrid,
  getMyProfile,
  getProfile,
  patchProfile,
  putFollow,
} from '../controllers/profile.controller.js';

const router = Router();

router.get('/', getMyProfile); // GET /api/profiles
router.get('/:username', getProfile); // GET /api/profiles/anna
router.patch('/', patchProfile); // PATCH /api/profiles
router.put('/:username/follow', putFollow); // PUT /api/profiles/anna/follow
router.delete('/:username/follow', deleteFollow); // DELETE /api/profiles/anna/follow
router.get('/:username/followers', getFollowers); // GET /api/profiles/anna/followers
router.get('/:username/following', getFollowing); // GET /api/profiles/anna/following
router.get('/:username/posts', getGrid); // GET /api/profiles/anna/posts?after=…

export default router;