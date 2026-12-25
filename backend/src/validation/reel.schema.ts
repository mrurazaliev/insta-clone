import { z } from 'zod';

export const reelFileSchema = z.object({ kind: z.enum(['video', 'cover']) });
