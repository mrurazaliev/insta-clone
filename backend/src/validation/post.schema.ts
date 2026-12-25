import { z } from 'zod';
import { text } from './text.js';

const shape = z.enum(['square', 'portrait', 'landscape']);

export const photoSchema = z.object({ shape });

export const captionSchema = z.object({ caption: text });

export const newPostSchema = z.object({
  requestId: z.uuid(),
  shape,
  caption: text,
  photos: z
    .array(z.uuid())
    .min(1)
    .max(30)
    .refine((ids) => new Set(ids).size === ids.length),
});

export type NewPost = z.infer<typeof newPostSchema>;
