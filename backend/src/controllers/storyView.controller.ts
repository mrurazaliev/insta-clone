import type { RequestHandler } from 'express';
import { addLike, addView, readViewers, removeLike } from '../services/storyView.service.js';
import { parse } from '../validation/parse.js';
import { viewersSchema } from '../validation/story.schema.js';

// who watches and likes comes from the session, never from the request (R-055)
export const putView: RequestHandler<{ id: string }> = async (req, res) => {
  await addView(req.account!.id, req.params.id);
  res.sendStatus(204);
};

export const putLike: RequestHandler<{ id: string }> = async (req, res) => {
  await addLike(req.account!.id, req.params.id);
  res.sendStatus(204);
};

export const deleteLike: RequestHandler<{ id: string }> = async (req, res) => {
  await removeLike(req.account!.id, req.params.id);
  res.sendStatus(204);
};

export const getViewers: RequestHandler<{ id: string }> = async (req, res) => {
  const { after } = parse(viewersSchema, req.query);
  res.json(await readViewers(req.account!.id, req.params.id, after));
};
