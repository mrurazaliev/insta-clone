import { z } from 'zod';

const shape = z.enum(['square', 'portrait', 'landscape']);

export const photoSchema = z.object({ shape });
