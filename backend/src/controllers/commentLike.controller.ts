import type { RequestHandler } from 'express';
import { addCommentLike, removeCommentLike } from '../services/commentLike.service.js';

type Place = { id: string; commentId: string };

// the person comes from the session, never from the request (R-055)
export const putCommentLike: RequestHandler<Place> = async (req, res) => {
  res.json(await addCommentLike(req.account!.id, req.params.id, req.params.commentId));
};

export const deleteCommentLike: RequestHandler<Place> = async (req, res) => {
  res.json(await removeCommentLike(req.account!.id, req.params.id, req.params.commentId));
};
