import { z } from 'zod';
import { isWebsite, withScheme } from './website';

// The server has the same rules in backend/src/validation/profile.schema.ts.
export const profileSchema = z.object({
  name: z.string().trim().max(64, 'error.nameLong'),
  bio: z.string().trim().max(150, 'error.bioLong'),
  website: z.string().trim().transform(withScheme).refine(isWebsite, 'error.website'),
});

export type ProfileValues = z.infer<typeof profileSchema>;