import { z } from 'zod';

// The server has the same rules in backend/src/validation/profile.schema.ts.
export const profileSchema = z.object({
  name: z.string().trim().max(64, 'error.nameLong'),
  bio: z.string().trim().max(150, 'error.bioLong'),
  isPrivate: z.boolean(),
});

export type ProfileValues = z.infer<typeof profileSchema>;