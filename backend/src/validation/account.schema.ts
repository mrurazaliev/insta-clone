import { z } from 'zod';

export const accountSchema = z
  .object({
    locale: z.enum(['en', 'ru']).optional(),
    theme: z.enum(['light', 'dark', 'device']).optional(),
  })
  .refine((change) => change.locale || change.theme);

export type AccountInput = z.infer<typeof accountSchema>;
