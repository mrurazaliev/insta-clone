import { Router } from 'express';
import { getAbout } from '../controllers/about.controller.js';
import { deleteFollow, getFollowers, getFollowing, putFollow } from '../controllers/follow.controller.js';
import { getGrid, getMyProfile, getProfile, getReposts, patchProfile } from '../controllers/profile.controller.js';

const router = Router();

router.get('/', getMyProfile); // GET /api/profiles
router.get('/:username', getProfile); // GET /api/profiles/anna
router.get('/:username/about', getAbout); // GET /api/profiles/anna/about
router.patch('/', patchProfile); // PATCH /api/profiles
router.put('/:username/follow', putFollow); // PUT /api/profiles/anna/follow
router.delete('/:username/follow', deleteFollow); // DELETE /api/profiles/anna/follow
router.get('/:username/followers', getFollowers); // GET /api/profiles/anna/followers
router.get('/:username/following', getFollowing); // GET /api/profiles/anna/following
router.get('/:username/posts', getGrid); // GET /api/profiles/anna/posts?after=…
router.get('/:username/reposts', getReposts); // GET /api/profiles/anna/reposts?after=…

export default router;