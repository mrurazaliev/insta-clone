import type { RequestHandler } from 'express';
import { acceptRequest, declineRequest, listChats, markRead } from '../services/chat.service.js';
import { readNews } from '../services/chatNews.service.js';
import { readChanges, readChat, sendMessage } from '../services/message.service.js';
import { beforeSchema, listSchema, newMessageSchema, readSchema, sinceSchema } from '../validation/chat.schema.js';
import { parse } from '../validation/parse.js';
import { placeSchema } from '../validation/place.js';

export const getNews: RequestHandler = async (req, res) => {
  res.json(await readNews(req.account!.id));
};

export const getChats: RequestHandler = async (req, res) => {
  const { requests } = parse(listSchema, req.query);
  res.json(await listChats(req.account!.id, parse(placeSchema, req.query).after, requests === '1'));
};

export const getChat: RequestHandler<{ username: string }> = async (req, res) => {
  res.json(await readChat(req.account!.id, req.params.username, parse(beforeSchema, req.query).before));
};

export const getChanges: RequestHandler<{ username: string }> = async (req, res) => {
  res.json(await readChanges(req.account!.id, req.params.username, parse(sinceSchema, req.query).since));
};

export const putRead: RequestHandler<{ username: string }> = async (req, res) => {
  await markRead(req.account!.id, req.params.username, parse(readSchema, req.body).to);
  res.sendStatus(204);
};

export const postAccept: RequestHandler<{ username: string }> = async (req, res) => {
  await acceptRequest(req.account!.id, req.params.username);
  res.sendStatus(204);
};

export const postDecline: RequestHandler<{ username: string }> = async (req, res) => {
  await declineRequest(req.account!.id, req.params.username);
  res.sendStatus(204);
};

// the author comes from the session, never from the request (R-055)
export const postMessage: RequestHandler<{ username: string }> = async (req, res) => {
  const { message, isNew } = await sendMessage(req.account!.id, req.params.username, parse(newMessageSchema, req.body));
  res.status(isNew ? 201 : 200).json(message);
};
