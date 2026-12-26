import { readFileSync } from 'node:fs';
import type { APIRequestContext, Page } from '@playwright/test';
import { ALL_FORMATS, BufferSource, BufferTarget, EncodedPacketSink, EncodedVideoPacketSource, Input, Mp4OutputFormat, Output } from 'mediabunny';
import type { Picture } from './create-window';
import { expect, webUrl } from './fixtures';

const types = { mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm' };

// The clips were made by Chromium: a second long, ten pictures, red on the left and blue on the right.
// `wide.mp4` is 1920 × 1080 px. `turned.mov` is stored lying and has to be turned to the right: upright it is red above
// and blue below. `silent.mp4` has no sound. `tall.mp4` is upright, 180 × 320 px, a second of red, green and blue each.
export function clip(name: 'wide.mp4' | 'turned.mov' | 'wide.webm' | 'silent.mp4' | 'tall.mp4'): Picture {
  const mimeType = types[name.split('.')[1] as keyof typeof types];
  return { name, mimeType, buffer: readFileSync(new URL(`./videos/${name}`, import.meta.url)) };
}

// A silent video that lasts this many seconds, with one picture a second.
export async function lasting(seconds: number): Promise<Picture> {
  const track = (await open(clip('silent.mp4').buffer).getPrimaryVideoTrack())!;
  const picture = (await new EncodedPacketSink(track).getFirstPacket())!;
  const decoderConfig = (await track.getDecoderConfig())!;

  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat(), target });
  const source = new EncodedVideoPacketSource('avc');
  output.addVideoTrack(source);
  await output.start();
  for (let at = 0; at < seconds; at++) {
    await source.add(picture.clone({ timestamp: at, duration: Math.min(1, seconds - at) }), { decoderConfig });
  }
  await output.finalize();
  return { name: `${seconds}s.mp4`, mimeType: types.mp4, buffer: Buffer.from(target.buffer!) };
}

const open = (file: Buffer) => new Input({ formats: ALL_FORMATS, source: new BufferSource(file) });

// The saved video of a Story: what is in it, and its bytes.
export async function savedVideo(request: APIRequestContext, id: string) {
  const { file, cover } = await (await request.get(`${webUrl}/api/stories/${id}/links`)).json();
  const buffer = await (await request.get(file)).body();
  return { buffer, cover: cover as string, ...(await contentOf(buffer)) };
}

// what is in a video
export async function contentOf(buffer: Buffer) {
  const input = open(buffer);
  const [video, sound] = [(await input.getPrimaryVideoTrack())!, await input.getPrimaryAudioTrack()];
  return {
    codec: await video.getCodec(),
    sound: sound && (await sound.getCodec()),
    width: await video.getDisplayWidth(),
    height: await video.getDisplayHeight(),
    seconds: await input.computeDuration(),
  };
}

// Shows a picture or the first frame of a video in a tab of its own, to look at its colours.
export async function show(page: Page, kind: 'img' | 'video', buffer: Buffer) {
  const tab = await page.context().newPage();
  const type = kind === 'img' ? 'image/jpeg' : types.mp4;
  await tab.setContent(`<${kind} width="320" src="data:${type};base64,${buffer.toString('base64')}"></${kind}>`);
  const shown = tab.locator(kind);
  await expect
    .poll(() => shown.evaluate((media) => (media instanceof HTMLVideoElement ? media.readyState >= 2 : (media as HTMLImageElement).naturalWidth > 0)))
    .toBe(true);
  return shown;
}

// A browser that cannot prepare pictures or sound.
export const withoutEncoder = (page: Page, kind: 'VideoEncoder' | 'AudioEncoder') =>
  page.addInitScript((name) => {
    const encoder = window[name as 'VideoEncoder'];
    encoder.isConfigSupported = async (config) => ({ supported: false, config });
  }, kind);

// Preparing stands still until `letPrepare`.
export const holdPreparing = (page: Page) =>
  page.addInitScript(() => {
    const go = new Promise<void>((resolve) => Object.assign(window, { go: resolve }));
    const { flush } = VideoEncoder.prototype;
    VideoEncoder.prototype.flush = async function () {
      await go;
      return flush.call(this);
    };
  });
export const letPrepare = (page: Page) => page.evaluate(() => (window as unknown as { go: () => void }).go());
