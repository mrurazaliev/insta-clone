import type { RequestHandler } from 'express';
import { readSaved, savePost, unsavePost } from '../services/save.service.js';
import { parse } from '../validation/parse.js';
import { placeSchema } from '../validation/place.js';

// the person comes from the session, never from the request (R-055)
export const putSave: RequestHandler<{ id: string }> = async (req, res) => {
  res.json(await savePost(req.account!.id, req.params.id));
};

export const deleteSave: RequestHandler<{ id: string }> = async (req, res) => {
  res.json(await unsavePost(req.account!.id, req.params.id));
};

export const getSaved: RequestHandler = async (req, res) => {
  const { after } = parse(placeSchema, req.query);
  res.json(await readSaved(req.account!.id, after));
};
