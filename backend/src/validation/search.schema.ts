import { z } from 'zod';

export const searchSchema = z.object({
  text: z
    .string()
    // people are used to «@» before a username
    .transform((typed) => typed.trim().replace(/^@/, '').trim())
    // the database cannot keep the zero character
    .pipe(z.string().min(1).max(64).refine((text) => !text.includes('\0'))),
});
