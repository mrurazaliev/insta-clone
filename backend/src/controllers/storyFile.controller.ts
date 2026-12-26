import type { Request, Response } from 'express';
import { saveStoryFile } from '../services/storyFile.service.js';
import { parse } from '../validation/parse.js';
import { storyFileSchema } from '../validation/story.schema.js';

export async function postStoryFile(file: Buffer, req: Request, res: Response) {
  const { kind } = parse(storyFileSchema, req.query);
  res.status(201).json({ id: await saveStoryFile(req.account!.id, file, kind) });
}
