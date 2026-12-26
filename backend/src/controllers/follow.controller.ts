import type { Request, RequestHandler } from 'express';
import {
  approveRequest,
  declineRequest,
  followAccount,
  listPeople,
  listRequests,
  removeFollower,
  unfollowAccount,
} from '../services/follow.service.js';
import { findProfile } from '../services/profile.service.js';
import { parse } from '../validation/parse.js';
import { listSchema, usernameSchema } from '../validation/profile.schema.js';

const usernameOf = (req: Request) => parse(usernameSchema, req.params.username);

// who follows and who answers comes from the session, never from the request (R-055)
export const putFollow: RequestHandler = async (req, res) => {
  const username = usernameOf(req);
  await followAccount(username, req.account!.id);
  res.json(await findProfile(username, req.account!.id));
};

export const deleteFollow: RequestHandler = async (req, res) => {
  const username = usernameOf(req);
  await unfollowAccount(username, req.account!.id);
  res.json(await findProfile(username, req.account!.id));
};

const getList =
  (side: 'followers' | 'following'): RequestHandler =>
  async (req, res) => {
    const { after } = parse(listSchema, req.query);
    res.json(await listPeople(req.account!.id, usernameOf(req), side, after));
  };

export const getFollowers = getList('followers');
export const getFollowing = getList('following');

export const deleteFollower: RequestHandler = async (req, res) => {
  await removeFollower(req.account!.id, usernameOf(req));
  res.sendStatus(204);
};

export const getRequests: RequestHandler = async (req, res) => {
  const { after } = parse(listSchema, req.query);
  res.json(await listRequests(req.account!.id, after));
};

export const putRequest: RequestHandler = async (req, res) => {
  await approveRequest(req.account!.id, usernameOf(req));
  res.sendStatus(204);
};

export const deleteRequest: RequestHandler = async (req, res) => {
  await declineRequest(req.account!.id, usernameOf(req));
  res.sendStatus(204);
};
