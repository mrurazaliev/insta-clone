import type { InputVideoTrack } from 'mediabunny';
import { expect, it } from 'vitest';
import { preparedSize } from '@/features/stories/create/video/video-rules';

const track = (width: number, height: number) =>
  ({ getDisplayWidth: () => Promise.resolve(width), getDisplayHeight: () => Promise.resolve(height) }) as unknown as InputVideoTrack;

it.each([
  ['taller than 9:16, as phones film now', 1080, 2400, 576, 1280],
  ['exactly 9:16', 1080, 1920, 720, 1280],
  ['small and tall: it is not made larger', 200, 900, 200, 900],
  ['with odd sides', 101, 901, 100, 900],
])('[010-AC26] a video %s fits whole into 720 × 1280 px', async (_, width, height, preparedWidth, preparedHeight) => {
  expect(await preparedSize(track(width, height))).toEqual({ width: preparedWidth, height: preparedHeight });
});
