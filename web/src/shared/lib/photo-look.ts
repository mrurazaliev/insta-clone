// The look of a photo: a filter and the person's own settings. The window of a new post draws with it, and so does
// the file that is sent, so both are the same. `filter` of a canvas would be shorter, but Safari may lack it (plan 018, D6).

type Settings = {
  // from -100 to 100
  brightness: number;
  contrast: number;
  saturation: number;
  warmth: number;
  // from 0 to 100
  fade: number;
  vignette: number;
};

export type Setting = keyof Settings;

// where the slider of each setting starts; all end at 100
export const settingStarts: Record<Setting, number> = { brightness: -100, contrast: -100, fade: 0, saturation: -100, warmth: -100, vignette: 0 };

// A filter is only settings with a name, so there is one way to change a picture.
const filters = {
  none: {},
  clear: { brightness: 12, contrast: 12 },
  warm: { warmth: 40, brightness: 5 },
  cold: { warmth: -40, contrast: 5 },
  vivid: { saturation: 45, contrast: 15 },
  soft: { contrast: -20, fade: 20, brightness: 8 },
  old: { fade: 45, warmth: 30, saturation: -35, vignette: 30 },
  mono: { saturation: -100 },
  strong: { contrast: 45 },
} satisfies Record<string, Partial<Settings>>;

export type Filter = keyof typeof filters;
export const filterNames = Object.keys(filters) as Filter[];

export type Look = Settings & { filter: Filter };

export const plain: Look = { filter: 'none', brightness: 0, contrast: 0, fade: 0, saturation: 0, warmth: 0, vignette: 0 };

export const isPlain = (look: Look) => (Object.keys(plain) as (keyof Look)[]).every((key) => look[key] === plain[key]);

// the filter and the settings of the person together, each as a share of its full strength
function strengthOf(look: Look, setting: Setting) {
  const ofFilter = (filters[look.filter] as Partial<Settings>)[setting] ?? 0;
  return Math.max(settingStarts[setting], Math.min(100, ofFilter + look[setting])) / 100;
}

// Changes the pixels in their place.
export function changePixels({ data, width, height }: Pick<ImageData, 'data' | 'width' | 'height'>, look: Look) {
  if (isPlain(look)) return;
  const light = strengthOf(look, 'brightness') * 80;
  const contrast = 1 + strengthOf(look, 'contrast') * 0.8;
  const colour = 1 + strengthOf(look, 'saturation');
  const warmth = strengthOf(look, 'warmth') * 40;
  const fade = strengthOf(look, 'fade') * 0.35;
  const vignette = strengthOf(look, 'vignette') * 0.7;
  const [middleX, middleY] = [(width - 1) / 2, (height - 1) / 2];
  // from the middle to a corner, squared
  const furthest = middleX ** 2 + middleY ** 2 || 1;

  for (let y = 0, i = 0; y < height; y++) {
    for (let x = 0; x < width; x++, i += 4) {
      const [red, green, blue] = [data[i]!, data[i + 1]!, data[i + 2]!];
      // how light the eye sees this colour
      const grey = 0.299 * red + 0.587 * green + 0.114 * blue;
      const edge = 1 - (vignette * ((x - middleX) ** 2 + (y - middleY) ** 2)) / furthest;
      const change = (value: number, warm: number) => {
        const coloured = grey + (value - grey) * colour + warm + light;
        const contrasted = (coloured - 128) * contrast + 128;
        return (contrasted + (190 - contrasted) * fade) * edge;
      };
      data[i] = change(red, warmth);
      data[i + 1] = change(green, 0);
      data[i + 2] = change(blue, -warmth);
    }
  }
}

// Gives the look to what is drawn on the canvas.
export function applyLook(context: CanvasRenderingContext2D, look: Look) {
  if (isPlain(look)) return;
  const { width, height } = context.canvas;
  const pixels = context.getImageData(0, 0, width, height);
  changePixels(pixels, look);
  context.putImageData(pixels, 0, 0);
}
