import { Router } from 'express';
import { getNotifications, putSeen } from '../controllers/notification.controller.js';

const router = Router();
router.get('/', getNotifications); // GET /api/notifications?filter=comments&after=<time>_<key>
router.put('/seen', putSeen); // PUT /api/notifications/seen

export default router;
