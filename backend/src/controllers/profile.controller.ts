import type { Request, RequestHandler, Response } from 'express';
import { changeAvatar, findProfile, updateProfile } from '../services/profile.service.js';
import { profileSchema, usernameSchema } from '../validation/profile.schema.js';
import { parse } from '../validation/parse.js';
import { readGrid } from '../services/post.service.js';
import { readReposts } from '../services/repost.service.js';
import { placeSchema } from '../validation/place.js';
const usernameOf = (req: Request) => parse(usernameSchema, req.params.username);

export const getMyProfile: RequestHandler = async (req, res) => {
  res.json(await findProfile(req.account!.username, req.account!.id));
};

export const getProfile: RequestHandler = async (req, res) => {
  res.json(await findProfile(usernameOf(req), req.account!.id));
};

// who changes a profile comes from the session, never from the request (R-055)
export const patchProfile: RequestHandler = async (req, res) => {
  res.json(await updateProfile(req.account!.id, parse(profileSchema, req.body)));
};

export const getGrid: RequestHandler = async (req, res) => {
  const { after } = parse(placeSchema, req.query);
  res.json(await readGrid(req.account!.id, usernameOf(req), after));
};

export const getReposts: RequestHandler = async (req, res) => {
  const { after } = parse(placeSchema, req.query);
  res.json(await readReposts(req.account!.id, usernameOf(req), after));
};

export async function putAvatar(photo: Buffer, req: Request, res: Response) {
  res.json(await changeAvatar(req.account!.id, photo));
}