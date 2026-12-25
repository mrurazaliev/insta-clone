import type { RequestHandler } from 'express';
import { findProfile, updateProfile } from '../services/profile.service.js';
import { parse } from '../validation/parse.js';
import { profileSchema, usernameSchema } from '../validation/profile.schema.js';

export const getMyProfile: RequestHandler = async (req, res) => {
  res.json(await findProfile(req.account!.username));
};

export const getProfile: RequestHandler = async (req, res) => {
  res.json(await findProfile(parse(usernameSchema, req.params.username)));
};

// whose profile is changed comes from the session, never from the request (R-055)
export const patchProfile: RequestHandler = async (req, res) => {
  res.json(await updateProfile(req.account!.id, parse(profileSchema, req.body)));
};
