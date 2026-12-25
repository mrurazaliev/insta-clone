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

// A place in a list of posts: the time and the id of the last post that was shown, as `next` gives them.
const place = z.object({ createdAt: z.iso.datetime().transform((time) => new Date(time)), id: z.uuid() });

export const gridSchema = z.object({
  after: z
    .string()
    .transform((text) => {
      const [createdAt, id] = text.split('_');
      return { createdAt, id };
    })
    .pipe(place)
    .optional(),
});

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

export type PlaceInGrid = z.infer<typeof gridSchema>['after'];
export type PlaceInFeed = z.infer<typeof feedSchema>['after'];

export const isPostId = (id: string) => z.uuid().safeParse(id).success;
