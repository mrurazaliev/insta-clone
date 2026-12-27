import { z } from 'zod';
import { text } from './text.js';

// the numbers in a chat: the database cannot compare with a bigger one
const biggest = 2 ** 31 - 1;
const numberInAddress = z
  .string()
  .regex(/^\d{1,10}$/)
  .transform(Number)
  .pipe(z.int().max(biggest));

// the list of chats, or of the requests
export const listSchema = z.object({ requests: z.literal('1').optional() });
export const beforeSchema = z.object({ before: numberInAddress.optional() });
export const sinceSchema = z.object({ since: numberInAddress });
export const readSchema = z.object({ to: z.int().min(1).max(biggest) });

const none = z.undefined().optional();

const messageText = text.refine((message) => message !== '');

// how loud 40 parts of a voice message are
const bars = z.array(z.int().min(0).max(100)).length(40);

// a text alone or about a Story or a note, a photo or a post with a text or without, or a voice message alone
export const newMessageSchema = z.union([
  z.object({ requestId: z.uuid(), text: messageText, photo: none, post: none, story: none, note: none, voice: none }),
  z.object({ requestId: z.uuid(), text: messageText.optional(), photo: z.uuid(), post: none, story: none, note: none, voice: none }),
  z.object({ requestId: z.uuid(), text: messageText.optional(), photo: none, post: z.uuid(), story: none, note: none, voice: none }),
  z.object({ requestId: z.uuid(), text: messageText, photo: none, post: none, story: z.uuid(), note: none, voice: none }),
  z.object({ requestId: z.uuid(), text: messageText, photo: none, post: none, story: none, note: z.uuid(), voice: none }),
  z.object({ requestId: z.uuid(), text: none, photo: none, post: none, story: none, note: none, voice: z.uuid(), bars }),
]);

export type NewMessage = z.infer<typeof newMessageSchema>;

// a flag, an emoji with a colour of skin and a joined one are one emoji too
const oneEmoji = new RegExp('^\\p{RGI_Emoji}$', 'v');
export const reactionSchema = z.object({ emoji: z.string().max(64).regex(oneEmoji) });
