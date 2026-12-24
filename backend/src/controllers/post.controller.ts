import type { RequestHandler } from 'express';
import { createPost } from '../services/post.service.js';
import { parse } from '../validation/parse.js';
import { newPostSchema } from '../validation/post.schema.js';

// the author comes from the session, never from the request (R-055)
export const postPost: RequestHandler = async (req, res) => {
  const { post, isNew } = await createPost(req.account!.id, parse(newPostSchema, req.body));
  res.status(isNew ? 201 : 200).json(post);
};
