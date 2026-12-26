import type { RequestHandler } from 'express';
import { createReel, readReels } from '../services/reel.service.js';
import { parse } from '../validation/parse.js';
import { placeSchema } from '../validation/place.js';
import { newReelSchema } from '../validation/reel.schema.js';

// the author comes from the session, never from the request (R-055)
export const postReel: RequestHandler = async (req, res) => {
  const { post, isNew } = await createReel(req.account!.id, parse(newReelSchema, req.body));
  res.status(isNew ? 201 : 200).json(post);
};

export const getReels: RequestHandler = async (req, res) => {
  const { after } = parse(placeSchema, req.query);
  res.json(await readReels(req.account!.id, after));
};
