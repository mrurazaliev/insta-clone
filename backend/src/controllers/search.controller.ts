import type { RequestHandler } from 'express';
import { searchPeople } from '../services/search.service.js';
import { parse } from '../validation/parse.js';
import { searchSchema } from '../validation/search.schema.js';

export const getPeople: RequestHandler = async (req, res) => {
  res.json(await searchPeople(parse(searchSchema, req.query).text));
};
