import { z } from 'zod';

// The site has the same rules in web/src/features/auth/schema.ts.
const email = z.string().trim().toLowerCase().max(254).pipe(z.email());
export const username = z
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

// Only empty fields are refused. A login no account can have is simply a wrong one (002-AC23).
export const loginSchema = z.object({
  login: z.string().trim().toLowerCase().min(1),
  password: z.string().min(1),
});

export const switchAccountSchema = z.object({ username });

export const resetSchema = z.object({ email });
// a secret that no link has is simply a wrong one
export const newPasswordSchema = z.object({ token: z.string().max(100), password });

export type NewPasswordInput = z.infer<typeof newPasswordSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
