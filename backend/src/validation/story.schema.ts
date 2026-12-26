import { z } from 'zod';
import { username } from './auth.schema.js';
import { time } from './place.js';
import { text } from './text.js';

export const storyFileSchema = z.object({ kind: z.enum(['photo', 'video']) });

// where the centre of a sticker is, in % of the frame
const place = z.number().min(0).max(100);

// must not stand beside the rest of the request
const absent = z.undefined().optional();

const storyWithFile = z.object({
  requestId: z.uuid(),
  file: z.uuid(),
  cover: z.uuid().optional(), // the first frame of a video
  color: z.string().regex(/^#[0-9a-f]{6}$/i),
  mentions: z
    .array(z.object({ username, x: place, y: place }))
    .max(10)
    .refine((mentions) => new Set(mentions.map((mention) => mention.username)).size === mentions.length),
  post: absent,
});

// a Story has either a file or a post (011-AC13)
export const newStorySchema = z.union([
  storyWithFile,
  z.object({ requestId: z.uuid(), post: z.uuid(), file: absent, mentions: absent }),
]);

export type NewStory = z.infer<typeof newStorySchema>;

export const newCommentSchema = z.object({ requestId: z.uuid(), text: text.refine((comment) => comment !== '') });

export type NewComment = z.infer<typeof newCommentSchema>;

// `answerTo` is a comment or an answer; one that no comment can have is answered like a deleted one
export const newPostCommentSchema = newCommentSchema.extend({ answerTo: z.string().optional() });

export type NewPostComment = z.infer<typeof newPostCommentSchema>;

// a name that no account can have is answered like one that nobody has (010-AC58)
export const authorSchema = z.object({ author: z.string() });

// A place in the row, as `next` gives it: when the first part was read, then the time and the author
// of the last circle that was shown.
export const traySchema = z.object({
  after: z
    .string()
    .transform((text) => {
      // a name can have «_» too
      const [readAt, createdAt, ...name] = text.split('_');
      return { readAt, createdAt, author: name.join('_') };
    })
    .pipe(z.object({ readAt: time, createdAt: time, author: username }))
    .optional(),
});

export type PlaceInTray = z.infer<typeof traySchema>['after'];

// A place in the list of viewers is the name of the last one who was shown: nothing else is told about people (010-AC101).
export const viewersSchema = z.object({ after: username.optional() });
