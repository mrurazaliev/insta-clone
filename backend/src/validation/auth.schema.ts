import { z } from 'zod';

// The site has the same rules in web/src/features/auth/schema.ts.
const email = z.string().trim().toLowerCase().max(254).pipe(z.email());
const username = z
  .string()
  .trim()
  .toLowerCase()
  // 1–30 letters, digits, periods, underscores; no period first, last or twice in a row
  .regex(/^(?!\.)(?!.*\.\.)[a-z0-9._]{1,30}(?<!\.)$/);
const password = z.string().min(8).max(128);

export const registerSchema = z.object({
  email,
  username,
  password,
  locale: z.enum(['en', 'ru']),
  theme: z.enum(['light', 'dark', 'device']),
});

export type RegisterInput = z.infer<typeof registerSchema>;
