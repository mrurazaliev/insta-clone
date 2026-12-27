import type { RequestHandler } from 'express';
import { deleteNote, readNote, readNotes, saveNote } from '../services/note.service.js';
import { songs } from '../songs.js';
import { newNoteSchema } from '../validation/note.schema.js';
import { parse } from '../validation/parse.js';

// whose note it is comes from the session, never from the request (R-055)
export const getNotes: RequestHandler = async (req, res) => {
  res.json(await readNotes(req.account!.id));
};

export const getNote: RequestHandler<{ username: string }> = async (req, res) => {
  res.json(await readNote(req.account!.id, req.params.username));
};

export const putNote: RequestHandler = async (req, res) => {
  res.json(await saveNote(req.account!.id, parse(newNoteSchema, req.body)));
};

export const removeNote: RequestHandler = async (req, res) => {
  await deleteNote(req.account!.id);
  res.sendStatus(204);
};

export const getSongs: RequestHandler = (_req, res) => {
  res.json({ songs });
};
