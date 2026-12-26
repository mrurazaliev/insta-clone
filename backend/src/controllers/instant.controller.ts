import type { Request, RequestHandler, Response } from 'express';
import { openInstant, readWaiting, saveInstantPhoto, sendInstant } from '../services/instant.service.js';
import { newInstantSchema, openInstantSchema } from '../validation/instant.schema.js';
import { parse } from '../validation/parse.js';

export async function postInstantPhoto(file: Buffer, req: Request, res: Response) {
  res.status(201).json({ id: await saveInstantPhoto(req.account!.id, file) });
}

// who sends and who opens comes from the session, never from the request (R-055)
export const postInstant: RequestHandler = async (req, res) => {
  const isNew = await sendInstant(req.account!.id, parse(newInstantSchema, req.body));
  res.status(isNew ? 201 : 200).json({});
};

export const getInstants: RequestHandler = async (req, res) => {
  res.json({ authors: await readWaiting(req.account!.id) });
};

export const postOpening: RequestHandler<{ id: string }> = async (req, res) => {
  res.json(await openInstant(req.account!.id, req.params.id, parse(openInstantSchema, req.body).requestId));
};
