import type { RequestHandler } from 'express';
import { readCardToShare } from '../services/post.service.js';
import { createStory, eraseStory, readLinks, readStories, readTray } from '../services/story.service.js';
import { parse } from '../validation/parse.js';
import { authorSchema, newStorySchema, traySchema } from '../validation/story.schema.js';

// the author comes from the session, never from the request (R-055)
export const postStory: RequestHandler = async (req, res) => {
  const { story, isNew } = await createStory(req.account!.id, parse(newStorySchema, req.body));
  res.status(isNew ? 201 : 200).json(story);
};

// what the window of a new Story shows of a post
export const getStoryCard: RequestHandler<{ id: string }> = async (req, res) => {
  res.json(await readCardToShare(req.account!.id, req.params.id));
};

export const getTray: RequestHandler = async (req, res) => {
  const { after } = parse(traySchema, req.query);
  res.json(await readTray(req.account!.id, after));
};

export const getStories: RequestHandler = async (req, res) => {
  const { author } = parse(authorSchema, req.query);
  res.json(await readStories(req.account!.id, author));
};

export const getLinks: RequestHandler<{ id: string }> = async (req, res) => {
  res.json(await readLinks(req.account!.id, req.params.id));
};

export const deleteStory: RequestHandler<{ id: string }> = async (req, res) => {
  await eraseStory(req.account!.id, req.params.id);
  res.sendStatus(204);
};
