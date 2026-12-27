import type { RequestHandler } from 'express';
import { saveProblem } from '../services/problem.service.js';
import { parse } from '../validation/parse.js';
import { newProblemSchema } from '../validation/problem.schema.js';

export const postProblem: RequestHandler = async (req, res) => {
  await saveProblem(req.account!.id, parse(newProblemSchema, req.body));
  res.sendStatus(204);
};
