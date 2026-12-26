import type { Request, Response } from 'express';
import { saveReelCover, saveReelVideo } from '../services/reelFile.service.js';
import { parse } from '../validation/parse.js';
import { reelFileSchema } from '../validation/reel.schema.js';

export async function postReelFile(file: Buffer, req: Request, res: Response) {
  const { kind } = parse(reelFileSchema, req.query);
  const save = kind === 'video' ? saveReelVideo : saveReelCover;
  res.status(201).json({ id: await save(req.account!.id, file) });
}
