import type { RequestHandler } from 'express';
import { sendMessage } from '../services/message.service.js';
import { newMessageSchema } from '../validation/chat.schema.js';
import { parse } from '../validation/parse.js';

// the author comes from the session, never from the request (R-055)
export const postMessage: RequestHandler<{ username: string }> = async (req, res) => {
  const { message, isNew } = await sendMessage(req.account!.id, req.params.username, parse(newMessageSchema, req.body));
  res.status(isNew ? 201 : 200).json(message);
};
