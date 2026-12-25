import { z } from 'zod';
import { username } from './auth.schema.js';

export const storyFileSchema = z.object({ kind: z.enum(['photo']) });

// where the centre of a sticker is, in % of the frame
const place = z.number().min(0).max(100);

export const newStorySchema = z.object({
  requestId: z.uuid(),
  file: z.uuid(),
  color: z.string().regex(/^#[0-9a-f]{6}$/i),
  mentions: z
    .array(z.object({ username, x: place, y: place }))
    .max(10)
    .refine((mentions) => new Set(mentions.map((mention) => mention.username)).size === mentions.length),
});

export type NewStory = z.infer<typeof newStorySchema>;
