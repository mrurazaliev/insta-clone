import type { RequestHandler } from 'express';
import { searchPeople, searchPosts } from '../services/search.service.js';
import { parse } from '../validation/parse.js';
import { searchPostsSchema, searchSchema } from '../validation/search.schema.js';

export const getPeople: RequestHandler = async (req, res) => {
  res.json(await searchPeople(parse(searchSchema, req.query).text));
};

export const getPosts: RequestHandler = async (req, res) => {
  const { text, after } = parse(searchPostsSchema, req.query);
  res.json(await searchPosts(req.account!.id, text, after));
};
