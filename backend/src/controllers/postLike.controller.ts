import type { RequestHandler } from 'express';
import { addLike, removeLike } from '../services/postLike.service.js';

// the person comes from the session, never from the request (R-055)
export const putLike: RequestHandler<{ id: string }> = async (req, res) => {
  res.json(await addLike(req.account!.id, req.params.id));
};

export const deleteLike: RequestHandler<{ id: string }> = async (req, res) => {
  res.json(await removeLike(req.account!.id, req.params.id));
};
