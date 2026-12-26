import express, { type Request, type RequestHandler, type Response } from 'express';
import { maxPhotoWeight, PhotoRejected } from '../lib/recreatePhoto.js';
import { VideoRejected } from '../lib/video/rebuildVideo.js';
import { ApiError } from './errors.js';

// a photo and a video have the same limit
const read = express.raw({ limit: maxPhotoWeight, type: () => true, inflate: false });

// each of them can weigh 10 MB, and the free server has little memory (ADR-0012)
const maxInWork = 8;
let inWork = 0;

// Gives the file of the request to `handle`. When too many are in work already, it is not even read.
export function withFile<Params>(handle: (file: Buffer, req: Request<Params>, res: Response) => Promise<void>): RequestHandler<Params> {
  return async (req, res) => {
    if (inWork >= maxInWork) throw new ApiError('service_unavailable');
    inWork++;
    try {
      await handle(await readFile(req as Request, res), req, res);
    } finally {
      inWork--;
    }
  };
}

function readFile(req: Request, res: Response) {
  const isVideo = req.query.kind === 'video' || req.path.endsWith('/video');
  return new Promise<Buffer>((resolve, reject) => {
    read(req, res, (err?: { status?: number }) => {
      if (err?.status === 413) return reject(isVideo ? new VideoRejected('weight') : new PhotoRejected('weight'));
      if (err) return reject(err);
      // there is no body at all when nothing was sent
      resolve(Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0));
    });
  });
}
