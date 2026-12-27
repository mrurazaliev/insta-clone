import { z } from 'zod';

export const reasons = ['spam', 'bullying', 'violence', 'nudity', 'other'] as const;

export const reportSchema = z.object({ reason: z.enum(reasons) });

export type Reason = z.infer<typeof reportSchema>['reason'];
