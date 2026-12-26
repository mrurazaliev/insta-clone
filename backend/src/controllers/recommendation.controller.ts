import type { RequestHandler } from 'express';
import { recommendPeople } from '../services/recommendation.service.js';

export const getRecommendations: RequestHandler = async (req, res) => {
  res.json(await recommendPeople(req.account!.id));
};
