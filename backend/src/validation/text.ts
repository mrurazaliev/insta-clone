import { z } from 'zod';

// A caption or a comment. The site has the same rule in web/src/shared/lib/text-rules.ts.
export const text = z
  .string()
  .transform((typed) => typed.replaceAll('\r\n', '\n').trim())
  // an emoji is one character here, as for the person who types it
  .refine((typed) => [...typed].length <= 2200)
  // PostgreSQL cannot store it
  .refine((typed) => !typed.includes('\0'));
