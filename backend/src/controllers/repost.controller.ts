import type { RequestHandler } from 'express';
import { addRepost, removeRepost } from '../services/repost.service.js';

// the person comes from the session, never from the request (R-055)
export const putRepost: RequestHandler<{ id: string }> = async (req, res) => {
  res.json(await addRepost(req.account!.id, req.params.id));
};

export const deleteRepost: RequestHandler<{ id: string }> = async (req, res) => {
  res.json(await removeRepost(req.account!.id, req.params.id));
};
