import type { RequestHandler } from 'express';
import { createComment, deleteComment, readAnswers, readComments } from '../services/postComment.service.js';
import { parse } from '../validation/parse.js';
import { placeSchema } from '../validation/place.js';
import { newPostCommentSchema } from '../validation/story.schema.js';

export const getComments: RequestHandler<{ id: string }> = async (req, res) => {
  const { after } = parse(placeSchema, req.query);
  res.json(await readComments(req.account!.id, req.params.id, after));
};

export const getAnswers: RequestHandler<{ id: string; commentId: string }> = async (req, res) => {
  const { after } = parse(placeSchema, req.query);
  res.json(await readAnswers(req.account!.id, req.params.id, req.params.commentId, after));
};

// the author comes from the session, never from the request (R-055)
export const postComment: RequestHandler<{ id: string }> = async (req, res) => {
  const { comment, isNew } = await createComment(req.account!.id, req.params.id, parse(newPostCommentSchema, req.body));
  res.status(isNew ? 201 : 200).json(comment);
};

export const removeComment: RequestHandler<{ id: string; commentId: string }> = async (req, res) => {
  await deleteComment(req.account!.id, req.params.id, req.params.commentId);
  res.sendStatus(204);
};
