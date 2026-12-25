import { z } from 'zod';
import { text } from './text.js';

export const newMessageSchema = z.object({ requestId: z.uuid(), text: text.refine((message) => message !== '') });

export type NewMessage = z.infer<typeof newMessageSchema>;
