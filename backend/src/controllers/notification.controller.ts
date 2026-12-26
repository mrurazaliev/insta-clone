import type { RequestHandler } from 'express';
import { markSeen, readNotifications } from '../services/notification.service.js';
import { notificationsSchema, seenSchema } from '../validation/notification.schema.js';
import { parse } from '../validation/parse.js';

// whose notifications they are comes from the session, never from the request (R-055)
export const getNotifications: RequestHandler = async (req, res) => {
  const { after, filter } = parse(notificationsSchema, req.query);
  res.json(await readNotifications(req.account!.id, after, filter));
};

export const putSeen: RequestHandler = async (req, res) => {
  await markSeen(req.account!.id, parse(seenSchema, req.body).to);
  res.status(204).end();
};
