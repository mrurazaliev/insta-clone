import { z } from 'zod';
import { findSong } from '../songs.js';
import { textUpTo } from './text.js';

// a text, a melody or both
export const newNoteSchema = z
  .object({
    requestId: z.uuid(),
    text: textUpTo(60).optional(),
    song: z.string().refine((id) => findSong(id)).optional(),
    audience: z.enum(['mutual', 'close']),
  })
  .refine(({ text, song }) => text || song);

export type NewNote = z.infer<typeof newNoteSchema>;
