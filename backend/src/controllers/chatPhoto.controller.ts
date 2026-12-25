import type { Request, Response } from 'express';
import { saveChatPhoto } from '../services/chatPhoto.service.js';

export async function postChatPhoto(file: Buffer, req: Request, res: Response) {
  res.status(201).json({ id: await saveChatPhoto(req.account!.id, file) });
}
