import { describe, expect, it } from 'vitest';
import { centred, keepInFrame, move, visiblePart } from '@/features/posts/create/crop';
import { ratios } from '@/features/posts/rules';

const wide = { width: 600, height: 300 };
const tall = { width: 200, height: 1000 };

describe('[005-AC9] a centred photo without zoom covers the frame', () => {
  it.each([
    [wide, 'square', { x: 150, y: 0, width: 300, height: 300 }],
    [wide, 'portrait', { x: 180, y: 0, width: 240, height: 300 }],
    [wide, 'landscape', { x: 13.5, y: 0, width: 573, height: 300 }],
    [tall, 'square', { x: 0, y: 400, width: 200, height: 200 }],
    [tall, 'portrait', { x: 0, y: 375, width: 200, height: 250 }],
  ] as const)('%o in %s', (photo, shape, expected) => {
    const part = visiblePart(photo, ratios[shape], centred);

    for (const side of ['x', 'y', 'width', 'height'] as const) expect(part[side]).toBeCloseTo(expected[side]);
  });
});

describe('[005-AC10] moving and zooming', () => {
  it('no move and no zoom leaves an empty place in the frame', () => {
    for (const photo of [wide, tall, { width: 1, height: 1 }]) {
      for (const ratio of Object.values(ratios)) {
        for (const zoom of [0, 1, 1.7, 3, 10]) {
          for (const [right, down] of [[-9, 0], [9, 0], [0, -9], [0, 9], [0.1, -0.2], [9, 9]] as const) {
            const crop = move(photo, ratio, keepInFrame(photo, ratio, { ...centred, zoom }), right, down);
            const part = visiblePart(photo, ratio, crop);

            expect(part.x).toBeGreaterThanOrEqual(-1e-9);
            expect(part.y).toBeGreaterThanOrEqual(-1e-9);
            expect(part.x + part.width).toBeLessThanOrEqual(photo.width + 1e-9);
            expect(part.y + part.height).toBeLessThanOrEqual(photo.height + 1e-9);
            expect(part.width / part.height).toBeCloseTo(ratio);
          }
        }
      }
    }
  });

  it('the zoom is from 1 to 3', () => {
    expect(keepInFrame(wide, 1, { ...centred, zoom: 0.5 }).zoom).toBe(1);
    expect(keepInFrame(wide, 1, { ...centred, zoom: 4 }).zoom).toBe(3);
    expect(visiblePart(wide, 1, { ...centred, zoom: 3 }).width).toBeCloseTo(100);
  });

  it('the photo follows the finger: half a frame to the right shows what was half a frame to the left', () => {
    const crop = move(wide, 1, { ...centred, zoom: 3 }, 0.5, 0);

    expect(visiblePart(wide, 1, crop)).toMatchObject({ x: expect.closeTo(200), y: expect.closeTo(100) });
  });

  it('a photo that was moved to the edge stays in the frame when the zoom goes back', () => {
    const corner = move(wide, 1, { ...centred, zoom: 3 }, 9, 9);

    expect(visiblePart(wide, 1, keepInFrame(wide, 1, { ...corner, zoom: 1 }))).toMatchObject({ x: expect.closeTo(0), y: expect.closeTo(0), width: 300 });
  });
});
