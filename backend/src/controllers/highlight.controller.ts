import type { RequestHandler } from 'express';
import {
  addHighlightStory,
  createHighlight,
  deleteHighlight,
  listHighlights,
  readHighlight,
  readHighlightStory,
  removeHighlightStory,
  renameHighlight,
} from '../services/highlight.service.js';
import { parse } from '../validation/parse.js';
import { placeSchema } from '../validation/place.js';
import { addStorySchema, highlightAuthorSchema, newHighlightSchema, renameHighlightSchema } from '../validation/highlight.schema.js';

export const postHighlight: RequestHandler = async (req, res) => {
  res.status(201).json(await createHighlight(req.account!.id, parse(newHighlightSchema, req.body)));
};

export const getHighlights: RequestHandler = async (req, res) => {
  const { author, after } = parse(highlightAuthorSchema, req.query);
  res.json(await listHighlights(req.account!.id, author, after));
};

export const getHighlight: RequestHandler<{ id: string }> = async (req, res) => {
  res.json(await readHighlight(req.account!.id, req.params.id, parse(placeSchema, req.query).after));
};

export const getHighlightStory: RequestHandler<{ id: string; storyId: string }> = async (req, res) => {
  res.json(await readHighlightStory(req.account!.id, req.params.id, req.params.storyId));
};

export const patchHighlight: RequestHandler<{ id: string }> = async (req, res) => {
  const { name } = parse(renameHighlightSchema, req.body);
  res.json(await renameHighlight(req.account!.id, req.params.id, name));
};

export const postHighlightStory: RequestHandler<{ id: string }> = async (req, res) => {
  const { story } = parse(addStorySchema, req.body);
  res.json(await addHighlightStory(req.account!.id, req.params.id, story));
};

export const deleteHighlightStory: RequestHandler<{ id: string; storyId: string }> = async (req, res) => {
  await removeHighlightStory(req.account!.id, req.params.id, req.params.storyId);
  res.sendStatus(204);
};

export const removeHighlight: RequestHandler<{ id: string }> = async (req, res) => {
  await deleteHighlight(req.account!.id, req.params.id);
  res.sendStatus(204);
};
