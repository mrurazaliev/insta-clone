import { z } from 'zod';
import { place } from './place.js';
import { altText, text } from './text.js';

const shape = z.enum(['square', 'portrait', 'landscape']);

export const photoSchema = z.object({ shape });

// `alts` are for all photos of the post, in their order
const alts = z.array(altText).max(30).optional();

// what the author changes after publishing; what is left out stays
export const postChangeSchema = z.object({ caption: text.optional(), isAi: z.boolean().optional(), alts });

export const newPostSchema = z
  .object({
    requestId: z.uuid(),
    shape,
    caption: text,
    isAi: z.boolean().default(false),
    photos: z
      .array(z.uuid())
      .min(1)
      .max(30)
      .refine((ids) => new Set(ids).size === ids.length),
    alts,
  })
  .refine(({ photos, alts }) => !alts || alts.length === photos.length);

export type NewPost = z.infer<typeof newPostSchema>;
export type PostChange = z.infer<typeof postChangeSchema>;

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
