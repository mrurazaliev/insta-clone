import { describe, expect, it } from 'vitest';
import { changePixels, filterNames, plain, type Look } from '@/shared/lib/photo-look';

type Pixel = [number, number, number];
const grey: Pixel = [120, 120, 120];

// a picture of one colour after the look; the pixel in the middle and the one in the corner
function after(look: Partial<Look>, colour: Pixel, size = 5) {
  const data = new Uint8ClampedArray(Array.from({ length: size * size }, () => [...colour, 255]).flat());
  changePixels({ data, width: size, height: size }, { ...plain, ...look });
  const at = (index: number) => [...data.slice(index * 4, index * 4 + 4)];
  return { middle: at((size * size - 1) / 2), corner: at(0) };
}

const spread = ([r, g, b]: number[]) => Math.max(r!, g!, b!) - Math.min(r!, g!, b!);

describe('[018-AC15] each setting changes the picture in its own way', () => {
  it('nothing chosen changes nothing', () => {
    expect(after({}, [10, 120, 250])).toEqual({ middle: [10, 120, 250, 255], corner: [10, 120, 250, 255] });
  });

  it('brightness, up and down', () => {
    expect(after({ brightness: 50 }, grey).middle[0]).toBeGreaterThan(120);
    expect(after({ brightness: -50 }, grey).middle[0]).toBeLessThan(120);
  });

  it('contrast moves dark and light apart, or together', () => {
    const between = (contrast: number) => after({ contrast }, [200, 200, 200]).middle[0]! - after({ contrast }, [60, 60, 60]).middle[0]!;
    expect(between(50)).toBeGreaterThan(140);
    expect(between(-50)).toBeLessThan(140);
  });

  it('fade makes black grey and leaves less colour', () => {
    expect(after({ fade: 100 }, [0, 0, 0]).middle[0]).toBeGreaterThan(40);
    expect(spread(after({ fade: 100 }, [200, 50, 50]).middle)).toBeLessThan(150);
  });

  it('saturation, down to black and white', () => {
    expect(spread(after({ saturation: 50 }, [150, 100, 100]).middle)).toBeGreaterThan(50);
    expect(spread(after({ saturation: -100 }, [200, 50, 90]).middle)).toBe(0);
  });

  it('warmth gives red and takes blue', () => {
    const [r, , b] = after({ warmth: 60 }, grey).middle;
    expect(r).toBeGreaterThan(120);
    expect(b).toBeLessThan(120);
  });

  it('a vignette darkens the corners and not the middle', () => {
    const { middle, corner } = after({ vignette: 100 }, grey);
    expect(middle[0]).toBe(120);
    expect(corner[0]).toBeLessThan(80);
  });

  it('what is transparent stays as it was', () => {
    expect(after({ brightness: 100, vignette: 100 }, grey).corner[3]).toBe(255);
  });
});

describe('[018-AC15] the filters', () => {
  it('there are eight besides «no filter», and each looks different', () => {
    const looks = filterNames.map((filter) => JSON.stringify([after({ filter }, [180, 90, 60]), after({ filter }, [20, 40, 80])]));
    expect(filterNames).toHaveLength(9);
    expect(new Set(looks).size).toBe(9);
  });

  it('the settings of the person are added to a filter, and never pass their ends', () => {
    expect(after({ filter: 'warm', brightness: 40 }, grey).middle[0]).toBeGreaterThan(after({ filter: 'warm' }, grey).middle[0]!);
    expect(after({ filter: 'mono', saturation: -100 }, [200, 50, 90])).toEqual(after({ filter: 'mono' }, [200, 50, 90]));
  });
});
