import type { RequestHandler } from 'express';
import { readCommented, readLiked } from '../services/activity.service.js';
import { parse } from '../validation/parse.js';
import { placeSchema } from '../validation/activity.schema.js';

export const getLiked: RequestHandler = async (req, res) => {
  const { after } = parse(placeSchema, req.query);
  res.json(await readLiked(req.account!.id, after));
};

export const getCommented: RequestHandler = async (req, res) => {
  const { after } = parse(placeSchema, req.query);
  res.json(await readCommented(req.account!.id, after));
};
