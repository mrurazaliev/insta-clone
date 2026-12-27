import { z } from 'zod';
import { usernameSchema } from '@/shared/lib/username';

// The server has the same rules in backend/src/validation/auth.schema.ts.
// A message here is the key of a text in the dictionaries.
const required = { error: 'error.required', abort: true };

export const registerSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, required)
    .max(254, { error: 'error.email', abort: true })
    .pipe(z.email('error.email')),
  username: usernameSchema,
  password: z.string().min(1, required).min(8, 'error.passwordShort').max(128, 'error.passwordLong'),
});

// the rules of registration are not checked at login
export const loginSchema = z.object({
  login: z.string().trim().min(1, required),
  password: z.string().min(1, required),
});

export const resetSchema = registerSchema.pick({ email: true });
export const newPasswordSchema = registerSchema.pick({ password: true });

export type ResetValues = z.infer<typeof resetSchema>;
export type NewPasswordValues = z.infer<typeof newPasswordSchema>;
export type LoginValues = z.infer<typeof loginSchema>;
export type RegisterValues = z.infer<typeof registerSchema>;
