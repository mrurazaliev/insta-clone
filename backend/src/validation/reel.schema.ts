import { z } from 'zod';
import { text } from './text.js';

export const reelFileSchema = z.object({ kind: z.enum(['video', 'cover']) });

// the files that were sent before
export const newReelSchema = z.object({ requestId: z.uuid(), video: z.uuid(), cover: z.uuid(), caption: text, isAi: z.boolean().default(false) });

export type NewReel = z.infer<typeof newReelSchema>;
