import { z } from 'zod';

export const storyFileSchema = z.object({ kind: z.enum(['photo']) });
