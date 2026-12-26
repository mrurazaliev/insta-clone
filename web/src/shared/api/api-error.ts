import type { PhotoProblem } from '@/shared/lib/photo-file';

type Data = { code?: string; fields?: string[]; minutes?: number; reason?: PhotoProblem };

// What the server said about a failed request. Empty when it said nothing readable.
export function errorData(error: unknown): Data {
  const data = (error as { data?: unknown } | undefined)?.data;
  return typeof data === 'object' && data !== null ? data : {};
}
