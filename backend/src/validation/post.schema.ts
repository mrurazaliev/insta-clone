import { z } from 'zod';

const shape = z.enum(['square', 'portrait', 'landscape']);

// The site has the same rule in web/src/features/posts/rules.ts.
const caption = z
  .string()
  .transform((text) => text.replaceAll('\r\n', '\n').trim())
  // an emoji is one character here, as for the person who types it
  .refine((text) => [...text].length <= 2200)
  // PostgreSQL cannot store it
  .refine((text) => !text.includes('\0'));

export const photoSchema = z.object({ shape });

export const captionSchema = z.object({ caption });

export const newPostSchema = z.object({
  requestId: z.uuid(),
  shape,
  caption,
  photos: z
    .array(z.uuid())
    .min(1)
    .max(30)
    .refine((ids) => new Set(ids).size === ids.length),
});

export type NewPost = z.infer<typeof newPostSchema>;

// A place in the feed: the time and the id of the last post that was shown, as `next` gives them.
export const feedSchema = z.object({
  after: z
    .string()
    .transform((text) => {
      const [createdAt, id] = text.split('_');
      return { createdAt, id };
    })
    .pipe(z.object({ createdAt: z.iso.datetime().transform((time) => new Date(time)), id: z.uuid() }))
    .optional(),
});

export type PlaceInFeed = z.infer<typeof feedSchema>['after'];

export const isPostId = (id: string) => z.uuid().safeParse(id).success;
