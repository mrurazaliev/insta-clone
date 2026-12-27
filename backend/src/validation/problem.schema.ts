import { z } from 'zod';
import { text } from './text.js';

export const newProblemSchema = z.object({
  requestId: z.uuid(),
  text: text.refine((typed) => typed !== '' && [...typed].length <= 1000),
});

export type NewProblem = z.infer<typeof newProblemSchema>;
