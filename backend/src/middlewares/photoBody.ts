import express, { type Request, type RequestHandler, type Response } from 'express';
import { maxPhotoWeight, PhotoRejected } from '../lib/recreatePhoto.js';
import { ApiError } from './errors.js';

const read = express.raw({ limit: maxPhotoWeight, type: () => true, inflate: false });

// each of them can weigh 10 MB, and the free server has little memory (ADR-0012)
const maxInWork = 8;
let inWork = 0;

// Gives the photo of the request to `handle`. When too many are in work already, it is not even read.
export function withPhoto(handle: (photo: Buffer, req: Request, res: Response) => Promise<void>): RequestHandler {
  return async (req, res) => {
    if (inWork >= maxInWork) throw new ApiError('service_unavailable');
    inWork++;
    try {
      await handle(await readPhoto(req, res), req, res);
    } finally {
      inWork--;
    }
  };
}

function readPhoto(req: Request, res: Response) {
  return new Promise<Buffer>((resolve, reject) => {
    read(req, res, (err?: { status?: number }) => {
      if (err) return reject(err.status === 413 ? new PhotoRejected('weight') : err);
      // there is no body at all when nothing was sent
      resolve(Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0));
    });
  });
}
