import { z } from 'zod';

// the database cannot keep the zero character
const text = z.string().trim().refine((value) => !value.includes('\0'));

export const usernameSchema = text.toLowerCase();

export const profileSchema = z.object({
  name: text.max(64),
  bio: text.max(150),
  // without it the account stays as it was
  isPrivate: z.boolean().optional(),
});

export type ProfileInput = z.infer<typeof profileSchema>;

// where the next part of a list starts
export const listSchema = z.object({ after: z.uuid().optional() });