import { Router } from 'express';
import { deleteFollower, deleteRequest, getRequests, putRequest } from '../controllers/follow.controller.js';

// my own followers and the requests of those who want to be
const router = Router();

router.get('/follow-requests', getRequests); // GET /api/follow-requests?after=…
router.put('/follow-requests/:username', putRequest); // PUT /api/follow-requests/anna
router.delete('/follow-requests/:username', deleteRequest); // DELETE /api/follow-requests/anna
router.delete('/followers/:username', deleteFollower); // DELETE /api/followers/anna

export default router;
