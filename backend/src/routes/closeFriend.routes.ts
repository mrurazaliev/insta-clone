import { Router } from 'express';
import { deleteCloseFriend, getCloseFriends, putCloseFriend } from '../controllers/closeFriend.controller.js';

const router = Router();

router.get('/', getCloseFriends); // GET /api/close-friends?after=…
router.put('/:username', putCloseFriend); // PUT /api/close-friends/anna
router.delete('/:username', deleteCloseFriend); // DELETE /api/close-friends/anna

export default router;
