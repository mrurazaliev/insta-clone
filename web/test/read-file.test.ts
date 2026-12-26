import { expect, it } from 'vitest';
import { readFile } from '@/features/stories/create/read-file';

// a folder dropped on the window, or a file that is gone: the browser refuses to read its bytes
const unreadable = {
  name: 'folder',
  slice: () => ({ arrayBuffer: () => Promise.reject(new DOMException('gone', 'NotFoundError')) }),
} as unknown as File;

it('[010-AC11] a file that cannot be read is refused with the reason', async () => {
  expect(await readFile(unreadable)).toBe('broken');
});
