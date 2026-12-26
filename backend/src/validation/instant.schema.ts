import { z } from 'zod';

// the photo that was sent before, and who gets it
export const newInstantSchema = z.object({ requestId: z.uuid(), photo: z.uuid(), to: z.enum(['close', 'mutual']) });

export const openInstantSchema = z.object({ requestId: z.uuid() });

export type NewInstant = z.infer<typeof newInstantSchema>;
