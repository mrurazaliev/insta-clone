import { z } from 'zod';
import { username } from './auth.schema.js';
import { placeSchema } from './place.js';

export const highlightName = z
  .string()
  .transform((typed) => typed.trim())
  .refine((typed) => [...typed].length >= 1 && [...typed].length <= 15)
  .refine((typed) => !typed.includes('\0'));

export const newHighlightSchema = z.object({
  name: highlightName,
  stories: z
    .array(z.uuid())
    .min(1)
    .max(100)
    .refine((ids) => new Set(ids).size === ids.length),
});

export const renameHighlightSchema = z.object({ name: highlightName });

export const addStorySchema = z.object({ story: z.uuid() });

export const highlightAuthorSchema = z.object({ author: username, after: placeSchema.shape.after });

export type NewHighlight = z.infer<typeof newHighlightSchema>;
