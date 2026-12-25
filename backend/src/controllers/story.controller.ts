import type { RequestHandler } from 'express';
import { createStory } from '../services/story.service.js';
import { parse } from '../validation/parse.js';
import { newStorySchema } from '../validation/story.schema.js';

// the author comes from the session, never from the request (R-055)
export const postStory: RequestHandler = async (req, res) => {
  const { story, isNew } = await createStory(req.account!.id, parse(newStorySchema, req.body));
  res.status(isNew ? 201 : 200).json(story);
};
