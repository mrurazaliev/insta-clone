import type { RequestHandler } from 'express';
import { readMessage, removeMessage } from '../services/message.service.js';
import { removeReaction, saveReaction } from '../services/reaction.service.js';
import { readStoryOfMessage } from '../services/storyMessage.service.js';
import { reactionSchema } from '../validation/chat.schema.js';
import { parse } from '../validation/parse.js';

export const getMessage: RequestHandler<{ id: string }> = async (req, res) => {
  res.json(await readMessage(req.account!.id, req.params.id));
};

export const getStory: RequestHandler<{ id: string }> = async (req, res) => {
  res.json(await readStoryOfMessage(req.account!.id, req.params.id));
};

export const deleteMessage: RequestHandler<{ id: string }> = async (req, res) => {
  await removeMessage(req.account!.id, req.params.id);
  res.status(204).end();
};

export const putReaction: RequestHandler<{ id: string }> = async (req, res) => {
  const { emoji } = parse(reactionSchema, req.body);
  await saveReaction(req.account!.id, req.params.id, emoji);
  res.status(204).end();
};

export const deleteReaction: RequestHandler<{ id: string }> = async (req, res) => {
  await removeReaction(req.account!.id, req.params.id);
  res.status(204).end();
};
