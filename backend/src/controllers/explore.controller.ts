import type { RequestHandler } from 'express';
import { byMeOrFollowed, readGridPart } from '../services/post.service.js';
import { parse } from '../validation/parse.js';
import { placeSchema } from '../validation/place.js';

// the posts of everybody else, whom the viewer does not follow (R-015, R-068)
export const getExplore: RequestHandler = async (req, res) => {
  const { after } = parse(placeSchema, req.query);
  const viewerId = req.account!.id;
  res.json(await readGridPart(viewerId, { NOT: byMeOrFollowed(viewerId) }, after));
};
