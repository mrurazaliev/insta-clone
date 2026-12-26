import { z } from 'zod';
import { ApiError } from '../middlewares/errors.js';

// Only a request that skips the form can get here with bad values, so no details are sent.
export function parse<T extends z.ZodType>(schema: T, body: unknown): z.infer<T> {
  const result = schema.safeParse(body);
  if (!result.success) throw new ApiError('bad_request');
  return result.data;
}

// An id from an address can be anything, and the database refuses some of it with an error.
export const isId = (id: string) => z.uuid().safeParse(id).success;
