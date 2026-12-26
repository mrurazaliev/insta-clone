import type { Request, Response } from 'express';
import { saveChatVoice } from '../services/chatVoice.service.js';

export async function postChatVoice(file: Buffer, req: Request, res: Response) {
  res.status(201).json({ id: await saveChatVoice(req.account!.id, file) });
}
