import { z } from 'zod';

export const textUpTo = (longest: number) =>
  z
    .string()
    .transform((typed) => typed.replaceAll('\r\n', '\n').trim())
    // an emoji is one character here, as for the person who types it
    .refine((typed) => [...typed].length <= longest)
    // PostgreSQL cannot store it
    .refine((typed) => !typed.includes('\0'));

// The site has the same rules in web/src/shared/lib/text-rules.ts.
// A caption or a comment.
export const text = textUpTo(2200);
// What a photo shows, for those who cannot see it.
export const altText = textUpTo(500);
