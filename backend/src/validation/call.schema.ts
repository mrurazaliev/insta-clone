import { z } from 'zod';

// what a browser says about its side of the connection; a usual one is about 6 KB
const description = z.string().min(1).max(50_000);

export const newCallSchema = z.object({ username: z.string(), video: z.boolean(), offer: description });
export const answerSchema = z.object({ answer: description });

export type NewCall = z.infer<typeof newCallSchema>;
