import type { Request, Response } from 'express';
import { savePhoto } from '../services/photo.service.js';
import { savePostVideo } from '../services/postVideo.service.js';
import { parse } from '../validation/parse.js';
import { photoSchema } from '../validation/post.schema.js';

export async function postPhoto(photo: Buffer, req: Request, res: Response) {
  const { shape } = parse(photoSchema, req.query);
  res.status(201).json({ id: await savePhoto(req.account!.id, photo, shape) });
}

export async function postPhotoVideo(video: Buffer, req: Request<{ id: string }>, res: Response) {
  const { id } = req.params;
  await savePostVideo(req.account!.id, id, video);
  res.status(201).json({ id });
}
