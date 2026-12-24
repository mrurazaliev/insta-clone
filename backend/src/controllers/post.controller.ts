import type { RequestHandler } from 'express';
import { createPost, readFeed, readPost } from '../services/post.service.js';
import { parse } from '../validation/parse.js';
import { feedSchema, newPostSchema } from '../validation/post.schema.js';

// the author comes from the session, never from the request (R-055)
export const postPost: RequestHandler = async (req, res) => {
  const { post, isNew } = await createPost(req.account!.id, parse(newPostSchema, req.body));
  res.status(isNew ? 201 : 200).json(post);
};

export const getFeed: RequestHandler = async (req, res) => {
  const { after } = parse(feedSchema, req.query);
  res.json(await readFeed(req.account!.id, after));
};

export const getPost: RequestHandler<{ id: string }> = async (req, res) => {
  res.json(await readPost(req.account!.id, req.params.id));
};
