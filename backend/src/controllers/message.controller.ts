import type { RequestHandler } from 'express';
import { readMessage } from '../services/message.service.js';

export const getMessage: RequestHandler<{ id: string }> = async (req, res) => {
  res.json(await readMessage(req.account!.id, req.params.id));
};
