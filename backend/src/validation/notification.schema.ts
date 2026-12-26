import { z } from 'zod';
import { time } from './place.js';

export const filters = ['following', 'comments', 'follows', 'mentions'] as const;

// Without a filter everything. A place in the list: the time and the key of the last row that was shown, as `next` gives them.
export const notificationsSchema = z.object({
  filter: z.enum(filters).optional(),
  after: z
    .string()
    .transform((text) => {
      const [createdAt, id] = text.split('_');
      return { createdAt, id };
    })
    .pipe(z.object({ createdAt: time, id: z.hash('md5') }))
    .optional(),
});

// the date of the newest row that was shown
export const seenSchema = z.object({ to: time });
