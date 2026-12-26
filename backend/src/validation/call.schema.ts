import { z } from 'zod';

// how a browser wants to be reached (SDP); one with a video has about 10 000 characters
const description = z.string().min(1).max(50_000);

export const newCallSchema = z.object({ username: z.string(), video: z.boolean(), offer: description });
export const answerSchema = z.object({ answer: description });

export type NewCall = z.infer<typeof newCallSchema>;
