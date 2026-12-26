import { Router } from 'express';
import { getInstants, postInstant, postInstantPhoto, postOpening } from '../controllers/instant.controller.js';
import { withFile } from '../middlewares/fileBody.js';

export const instantPhotoRouter = Router();
instantPhotoRouter.post('/', withFile(postInstantPhoto)); // POST /api/instant-photos

export const instantRouter = Router();
instantRouter.get('/', getInstants); // GET /api/instants
instantRouter.post('/', postInstant); // POST /api/instants
instantRouter.post('/:id/open', postOpening); // POST /api/instants/:id/open
