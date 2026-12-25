import { z } from 'zod';
import { place } from './place.js';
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

// The feed shows people the viewer follows and the viewer first (`mine`), then the `rest`: its place has the group too.
export const feedSchema = z.object({
  after: z
    .string()
    .transform((text) => {
      const [group, createdAt, id] = text.split('_');
      return { group, createdAt, id };
    })
    .pipe(place.extend({ group: z.enum(['mine', 'rest']) }))
    .optional(),
});

export type PlaceOnHome = z.infer<typeof feedSchema>['after'];
