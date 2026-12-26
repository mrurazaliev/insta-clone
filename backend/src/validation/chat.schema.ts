import { z } from 'zod';
import { text } from './text.js';

// the numbers in a chat: the database cannot compare with a bigger one
const biggest = 2 ** 31 - 1;
const numberInAddress = z
  .string()
  .regex(/^\d{1,10}$/)
  .transform(Number)
  .pipe(z.int().max(biggest));

export const beforeSchema = z.object({ before: numberInAddress.optional() });
export const sinceSchema = z.object({ since: numberInAddress });
export const readSchema = z.object({ to: z.int().min(1).max(biggest) });

const none = z.undefined().optional();

// a text, a photo or a post, never two of them
export const newMessageSchema = z.union([
  z.object({ requestId: z.uuid(), text: text.refine((message) => message !== ''), photo: none, post: none }),
  z.object({ requestId: z.uuid(), photo: z.uuid(), text: none, post: none }),
  z.object({ requestId: z.uuid(), post: z.uuid(), text: none, photo: none }),
]);

export type NewMessage = z.infer<typeof newMessageSchema>;

// a flag, an emoji with a colour of skin and a joined one are one emoji too; the site checks the same (one-emoji.ts)
const oneEmoji = new RegExp('^\\p{RGI_Emoji}$', 'v');
export const reactionSchema = z.object({ emoji: z.string().max(64).regex(oneEmoji) });
