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

// a text or a photo, never both
export const newMessageSchema = z.union([
  z.strictObject({ requestId: z.uuid(), text: text.refine((message) => message !== '') }),
  z.strictObject({ requestId: z.uuid(), photo: z.uuid() }),
]);

export type NewMessage = z.infer<typeof newMessageSchema>;
