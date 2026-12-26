import type { Request, RequestHandler, Response } from 'express';
import { changeAvatar, findProfile, followAccount, listPeople, unfollowAccount, updateProfile } from '../services/profile.service.js';
import { listSchema, profileSchema, usernameSchema } from '../validation/profile.schema.js';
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

// who changes a profile or follows comes from the session, never from the request (R-055)
export const patchProfile: RequestHandler = async (req, res) => {
  res.json(await updateProfile(req.account!.id, parse(profileSchema, req.body)));
};

export const putFollow: RequestHandler = async (req, res) => {
  res.json(await followAccount(usernameOf(req), req.account!.id));
};

export const deleteFollow: RequestHandler = async (req, res) => {
  res.json(await unfollowAccount(usernameOf(req), req.account!.id));
};

const getList =
  (side: 'followers' | 'following'): RequestHandler =>
  async (req, res) => {
    const { after } = parse(listSchema, req.query);
    res.json(await listPeople(usernameOf(req), side, after));
  };

export const getFollowers = getList('followers');
export const getFollowing = getList('following');

export const getGrid: RequestHandler = async (req, res) => {
  const { after } = parse(placeSchema, req.query);
  res.json(await readGrid(usernameOf(req), after));
};

export const getReposts: RequestHandler = async (req, res) => {
  const { after } = parse(placeSchema, req.query);
  res.json(await readReposts(usernameOf(req), after));
};

export async function putAvatar(photo: Buffer, req: Request, res: Response) {
  res.json(await changeAvatar(req.account!.id, photo));
}