import { z } from 'zod';
import { websiteSchema } from './website.js';

// the database cannot keep the zero character
const text = z.string().trim().refine((value) => !value.includes('\0'));

export const usernameSchema = text.toLowerCase();

// what is not sent stays as it was
export const profileSchema = z
  .object({ name: text.max(64), bio: text.max(150), website: websiteSchema, isPrivate: z.boolean() })
  .partial()
  .refine((change) => Object.keys(change).length > 0);

export type ProfileInput = z.infer<typeof profileSchema>;

// where the next part of a list starts
export const listSchema = z.object({ after: z.uuid().optional() });