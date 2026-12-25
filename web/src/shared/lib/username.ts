import { z } from 'zod';

// The server has the same rule in backend/src/validation/auth.schema.ts.
// The message is the key of a text in the dictionaries.
export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, { error: 'error.required', abort: true })
  .regex(/^(?!\.)(?!.*\.\.)[a-z0-9._]{1,30}(?<!\.)$/, 'error.username');
