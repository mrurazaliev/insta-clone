import { z } from 'zod';

export const accountSchema = z
  .object({
    locale: z.enum(['en', 'ru']).optional(),
    theme: z.enum(['light', 'dark', 'device']).optional(),
  })
  .refine((change) => change.locale || change.theme);

export type AccountInput = z.infer<typeof accountSchema>;

export const usernamesSchema = z.object({
  start: z.string().trim().toLowerCase(),
  // names between commas
  without: z
    .string()
    .transform((names) => names.split(',').filter((name) => /^[a-z0-9._]+$/.test(name)))
    .default([]),
});

export type UsernamesInput = z.infer<typeof usernamesSchema>;
