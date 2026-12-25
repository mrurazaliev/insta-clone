import sharp, { type Color } from 'sharp';
import { describe, expect, it } from 'vitest';
import { maxPhotoWeight, recreatePhoto, type Shape } from '../src/lib/recreatePhoto.js';

const picture = (width: number, height: number, background: Color = 'red') =>
  sharp({ create: { width, height, channels: 3, background } });

async function sizeOf(photo: Buffer) {
  const { format, width, height } = await sharp(photo).metadata();
  return `${format} ${width}x${height}`;
}

// 'accepted', or why the photo was refused
const answer = (file: Buffer) =>
  recreatePhoto(file, 'square').then(
    () => 'accepted',
    (err: { reason?: string }) => err.reason,
  );

describe('[005-AC27] a file that is not a photo is refused by its content', () => {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"><rect width="9" height="9"/></svg>';

  it.each([
    ['a GIF', () => picture(9, 9).gif().toBuffer()],
    ['an SVG', async () => Buffer.from(svg)],
    ['a page', async () => Buffer.from('<!doctype html><script>alert(1)</script>')],
    ['a text', async () => Buffer.from('not a photo')],
    ['an empty file', async () => Buffer.alloc(0)],
  ])('%s', async (_name, make) => {
    expect(await answer(await make())).toBe('type');
  });

  it.each(['jpeg', 'png', 'webp'] as const)('a %s that was cut off', async (format) => {
    const whole = await picture(600, 600, 'red').composite([{ input: await picture(200, 200, 'blue').png().toBuffer() }]).toFormat(format).toBuffer();

    expect(await answer(whole)).toBe('accepted');
    expect(await answer(whole.subarray(0, whole.length / 2))).toBe('broken');
  });

  it('only the first bytes are those of a photo', async () => {
    const file = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(500, 7)]);

    expect(await answer(file)).toBe('broken');
  });
});

describe('[005-AC28] a photo that is too large is refused', () => {
  it('10 MB are accepted, one byte more is not', async () => {
    const photo = await picture(100, 100).jpeg().toBuffer();
    // whatever stands after the end of a JPEG is not read
    const ofWeight = (weight: number) => Buffer.concat([photo, Buffer.alloc(weight - photo.length)]);

    expect(maxPhotoWeight).toBe(10 * 1024 * 1024);
    expect(await answer(ofWeight(maxPhotoWeight))).toBe('accepted');
    expect(await answer(ofWeight(maxPhotoWeight + 1))).toBe('weight');
  });

  it('50 megapixels are accepted, one row more is not', async () => {
    const [allowed, larger] = await Promise.all([picture(10_000, 5_000).png().toBuffer(), picture(10_000, 5_001).png().toBuffer()]);

    expect(await answer(allowed)).toBe('accepted');
    expect(await answer(larger)).toBe('pixels');
  });

  it('a small file that says it is enormous', async () => {
    const file = await picture(10, 10).png().toBuffer();
    // the width and the height in the header of a PNG
    file.writeUInt32BE(60_000, 16);
    file.writeUInt32BE(60_000, 20);

    expect(['pixels', 'broken']).toContain(await answer(file));
  });
});

describe('[005-AC29] an accepted photo is created anew in two sizes', () => {
  it.each<[Shape, string, string]>([
    ['square', '1080x1080', '480x480'],
    ['portrait', '1080x1350', '480x600'],
    ['landscape', '1080x565', '480x251'],
  ])('%s', async (shape, large, small) => {
    const photo = await recreatePhoto(await picture(3000, 3000).png().toBuffer(), shape);

    expect([await sizeOf(photo.large), await sizeOf(photo.small)]).toEqual([`jpeg ${large}`, `jpeg ${small}`]);
  });

  it('a small photo is not enlarged', async () => {
    const photo = await recreatePhoto(await picture(300, 900).webp().toBuffer(), 'square');

    expect([await sizeOf(photo.large), await sizeOf(photo.small)]).toEqual(['jpeg 300x300', 'jpeg 300x300']);
  });

  it('the place and the camera are not kept', async () => {
    const file = await picture(1200, 1200)
      .withExif({ IFD0: { Make: 'SecretCamera' }, IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '41/1 18/1 0/1' } })
      .jpeg()
      .toBuffer();
    expect((await sharp(file).metadata()).exif?.toString('latin1')).toContain('SecretCamera');

    const { large, small } = await recreatePhoto(file, 'square');

    for (const photo of [large, small]) {
      const { exif, xmp, iptc } = await sharp(photo).metadata();
      expect([exif, xmp, iptc]).toEqual([undefined, undefined, undefined]);
      expect(photo.includes('SecretCamera')).toBe(false);
    }
  });

  it('transparent places become white', async () => {
    const file = await sharp({ create: { width: 50, height: 50, channels: 4, background: '#0000' } }).png().toBuffer();

    expect(await colourOf((await recreatePhoto(file, 'square')).large)).toEqual([255, 255, 255]);
  });
});

describe('[005-AC89] the first frame of an animated file is taken', () => {
  // 8x8, a red frame and a blue one
  const animatedPng =
    'iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAACGFjVEwAAAACAAAAAPONk3AAAAAaZmNUTAAAAAAAAAAIAAAACAAAAAAAAAAAAAEACgAA8k66YgAAABJJREFUCJlj+M/AgBVhFx20EgAo/z/BUyqnpQAAABpmY1RMAAAAAQAAAAgAAAAIAAAAAAAAAAAAAQAKAABpPVC2AAAAFGZkQVQAAAACCJljYGD4jwMNKQkAqXA/wZo5aWEAAAAASUVORK5CYII=';

  async function animatedWebp() {
    const frames = await Promise.all(['red', 'blue'].map((colour) => picture(8, 8, colour).png().toBuffer()));
    return sharp(frames, { join: { animated: true } }).webp({ lossless: true }).toBuffer();
  }

  it.each([
    ['PNG', async () => Buffer.from(animatedPng, 'base64')],
    ['WebP', animatedWebp],
  ])('%s', async (_name, make) => {
    const { large } = await recreatePhoto(await make(), 'square');

    expect(await sizeOf(large)).toBe('jpeg 8x8');
    const [red, green, blue] = await colourOf(large);
    expect(red).toBeGreaterThan(240);
    expect(Math.max(green!, blue!)).toBeLessThan(15);
  });
});

// the average colour
async function colourOf(photo: Buffer) {
  const { channels } = await sharp(photo).stats();
  return channels.map((channel) => Math.round(channel.mean));
}
