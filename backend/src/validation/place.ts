import { z } from 'zod';

export const time = z.iso.datetime().transform((text) => new Date(text));

// A place in a list from the newest to the oldest: the time and the id of the last row that was shown,
// as `next` gives them.
export const placeSchema = z.object({
  after: z
    .string()
    .transform((text) => {
      const [createdAt, id] = text.split('_');
      return { createdAt, id };
    })
    .pipe(z.object({ createdAt: time, id: z.uuid() }))
    .optional(),
});

export type Place = z.infer<typeof placeSchema>['after'];
