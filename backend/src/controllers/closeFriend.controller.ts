import type { Request, RequestHandler } from 'express';
import { addCloseFriend, listFollowers, removeCloseFriend } from '../services/closeFriend.service.js';
import { parse } from '../validation/parse.js';
import { listSchema, usernameSchema } from '../validation/profile.schema.js';

const usernameOf = (req: Request) => parse(usernameSchema, req.params.username);

// the owner of the list comes from the session, never from the request (R-055)
export const getCloseFriends: RequestHandler = async (req, res) => {
  res.json(await listFollowers(req.account!.id, parse(listSchema, req.query).after));
};

export const putCloseFriend: RequestHandler = async (req, res) => {
  await addCloseFriend(req.account!.id, usernameOf(req));
  res.status(204).end();
};

export const deleteCloseFriend: RequestHandler = async (req, res) => {
  await removeCloseFriend(req.account!.id, usernameOf(req));
  res.status(204).end();
};
