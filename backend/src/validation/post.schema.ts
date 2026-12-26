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

// The feed takes posts from two queues in turn. Its place has the turn and the place in each queue,
// empty while nothing of that queue was shown: `turn_createdAt_id_createdAt_id`.
const placeInQueue = z.union([z.object({ createdAt: z.literal(''), id: z.literal('') }).transform(() => undefined), place]);

export const feedSchema = z.object({
  after: z
    .string()
    .transform((text) => {
      const [turn, mineAt, mine, othersAt, others] = text.split('_');
      return { turn, mine: { createdAt: mineAt, id: mine }, others: { createdAt: othersAt, id: others } };
    })
    .pipe(z.object({ turn: z.enum(['0', '1', '2']).transform(Number), mine: placeInQueue, others: placeInQueue }))
    .optional(),
});

export type PlaceOnHome = z.infer<typeof feedSchema>['after'];
