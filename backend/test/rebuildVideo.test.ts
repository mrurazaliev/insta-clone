import { describe, expect, it } from 'vitest';
import { rebuildVideo } from '../src/lib/rebuildVideo.js';
import { readSettings } from '../src/lib/h264.js';
import { clip, cropToShown720, largest, makeVideo, ofWeight, openVideo, sayingItLasts, tooTall, tooWide, vp9, webm, withPiece } from './videos/videos.js';

const megabyte = 1024 * 1024;

// 'accepted', or why the video was refused
const answer = (file: Buffer) =>
  rebuildVideo(file).then(
    () => 'accepted',
    (err: { reason?: string }) => err.reason,
  );

const seconds = (count: number) => Array.from({ length: count }, () => 1);

function changed(file: Buffer, change: (copy: Buffer) => void) {
  const copy = Buffer.from(file);
  change(copy);
  return copy;
}

describe('[010-AC39] what is not a video MP4 with H.264 and AAC is refused by its content', () => {
  it.each<[string, () => Buffer | Promise<Buffer>]>([
    ['a WebM', () => webm],
    ['a MOV', () => changed(clip, (copy) => copy.write('qt  ', 8))],
    ['a page', () => Buffer.from('<!doctype html><script>alert(1)</script>')],
    ['an empty file', () => Buffer.alloc(0)],
    ['an MP4 with VP9', () => vp9],
    ['only sound', () => makeVideo(clip, { onlySound: true })],
    ['two videos in one', () => makeVideo(clip, { secondPicture: true })],
  ])('%s', async (_name, make) => {
    expect(await answer(await make())).toBe('type');
  });

  it.each<[string, () => Buffer | Promise<Buffer>]>([
    ['only the first bytes are those of an MP4', () => Buffer.concat([clip.subarray(0, 24), Buffer.alloc(500, 7)])],
    ['a half', () => clip.subarray(0, clip.length / 2)],
    ['without its last byte', () => clip.subarray(0, -1)],
    ['a damaged middle', async () => changed(await makeVideo(largest, { pictures: seconds(10) }), (copy) => copy.fill(0, 4000, 6000))],
    ['a piece that no video has', () => makeVideo(clip, { data: withPiece(31, 'something') })],
    ['a piece that ends after its picture', () => makeVideo(clip, { data: (data) => data.subarray(0, -1) })],
    ['a picture without a picture', () => makeVideo(clip, { data: () => withPiece(6, 'text')(new Uint8Array()) })],
    ['a header that says it lasts longer', () => sayingItLasts(clip, 57_600 * 5)],
    ['a header that does not say how long it lasts', () => sayingItLasts(clip, 0)],
  ])('damaged: %s', async (_name, make) => {
    expect(await answer(await make())).toBe('broken');
  });
});

describe('[010-AC40] a video that is too large is refused', () => {
  it('10 MB are accepted, one byte more is not', async () => {
    expect(await answer(ofWeight(clip, 10 * megabyte))).toBe('accepted');
    expect(await answer(ofWeight(clip, 10 * megabyte + 1))).toBe('weight');
  });

  it('720 × 1280 px are accepted, a little more is not', async () => {
    expect([await answer(largest), await answer(tooWide), await answer(tooTall)]).toEqual(['accepted', 'size', 'size']);
  });

  it('a header that says the picture is smaller does not help', async () => {
    const file = await makeVideo(tooWide, { header: { codedWidth: 144, codedHeight: 256 } });

    const { pictures } = await openVideo(file);
    expect(await pictures.track.getCodedWidth()).toBe(144);
    expect(await answer(file)).toBe('size');
  });

  it('a video is measured the way it is shown', async () => {
    expect(await answer(await makeVideo(largest, { rotation: 180 }))).toBe('accepted');
    expect(await answer(await makeVideo(largest, { rotation: 90 }))).toBe('size');
  });

  it('720 px stay accepted when the decoder unpacks 16 px more', async () => {
    const file = await makeVideo(cropToShown720(tooWide), { header: { codedWidth: 720, codedHeight: 1280 } });
    const { pictures } = await openVideo(file);
    const size = readSettings((await pictures.track.getDecoderConfig())!.description as Uint8Array).size;

    expect(size).toMatchObject({ width: 720, height: 1280, unpackedWidth: 736, unpackedHeight: 1280 });
    expect(await answer(file)).toBe('accepted');
  });

  it('60.9 seconds are accepted, 61 are not', async () => {
    expect(await answer(await makeVideo(largest, { pictures: [...seconds(60), 0.9] }))).toBe('accepted');
    expect(await answer(await makeVideo(largest, { pictures: seconds(61) }))).toBe('length');
  });

  it('a header that says the video is shorter does not help', async () => {
    expect(await answer(sayingItLasts(await makeVideo(largest, { pictures: seconds(61) }), 57_600))).toBe('length');
  });

  it('sound that is longer than the pictures counts too', async () => {
    expect(await answer(await makeVideo(clip, { sound: [0, 60] }))).toBe('accepted');
    expect(await answer(await makeVideo(clip, { sound: [0, 61] }))).toBe('length');
  });

  it('thousands of tiny pieces that would fill the memory', async () => {
    const pictures = Array.from({ length: 10_001 }, () => 0.001);

    expect(await answer(await makeVideo(clip, { pictures, sound: [0] }))).toBe('broken');
  });
});

describe('[010-AC42] an accepted video is put together anew', () => {
  const bytes = (packets: { data: Uint8Array }[]) => packets.map(({ data }) => Buffer.from(data).toString('base64'));
  const times = (packets: { timestamp: number; duration: number; type: string }[]) =>
    packets.map(({ timestamp, duration, type }) => [timestamp.toFixed(4), duration.toFixed(4), type]);

  it('the pictures and the sound are the same', async () => {
    const [before, after] = [await openVideo(clip), await openVideo(await rebuildVideo(clip))];

    expect(bytes(after.pictures.packets)).toEqual(bytes(before.pictures.packets));
    expect(times(after.pictures.packets)).toEqual(times(before.pictures.packets));
    expect(bytes(after.sound!.packets)).toEqual(bytes(before.sound!.packets));
    expect(times(after.sound!.packets)).toEqual(times(before.sound!.packets));
    expect(await after.pictures.track.getDecoderConfig()).toEqual(await before.pictures.track.getDecoderConfig());
    expect(await after.sound!.track.getDecoderConfig()).toEqual(await before.sound!.track.getDecoderConfig());
  });

  it('a video without sound stays without it', async () => {
    const { input } = await openVideo(await rebuildVideo(largest));

    expect((await input.getTracks()).map((track) => track.type)).toEqual(['video']);
  });

  it('it stays turned', async () => {
    const { pictures } = await openVideo(await rebuildVideo(await makeVideo(clip, { rotation: 90 })));

    expect(await pictures.track.getRotation()).toBe(90);
  });

  it('its header says the real size', async () => {
    const lying = await makeVideo(clip, { header: { codedWidth: 1000, codedHeight: 10 } });

    const { pictures } = await openVideo(await rebuildVideo(lying));

    expect([await pictures.track.getCodedWidth(), await pictures.track.getCodedHeight()]).toEqual([144, 256]);
  });

  it('the title, the place, the camera, other tracks and pieces stay behind', async () => {
    const secrets = ['SecretTitle', '+41.3111+069.2797/', 'SecretCamera', 'SecretName', 'SecretWords', 'SecretPiece', 'SecretEnd'];
    const [title, place, camera, name, words, piece, end] = secrets as [string, string, string, string, string, string, string];
    const video = await makeVideo(clip, {
      tags: { title, raw: { '©xyz': place, '©mak': camera } },
      name,
      subtitles: `WEBVTT\n\n00:00.000 --> 00:01.000\n${words}\n`,
      data: withPiece(6, piece),
    });
    const file = Buffer.concat([ofWeight(video, video.length + 100), Buffer.from(end)]);
    expect(secrets.filter((secret) => !file.includes(secret))).toEqual([]);

    const rebuilt = await rebuildVideo(file);

    expect(secrets.filter((secret) => rebuilt.includes(secret))).toEqual([]);
    const { input } = await openVideo(rebuilt);
    expect((await input.getTracks()).map((track) => track.type)).toEqual(['video', 'audio']);
    expect((await openVideo(rebuilt)).pictures.packets).toHaveLength(10);
  });

  it('extra bytes after the picture settings stay behind', async () => {
    const file = await makeVideo(clip, { videoTail: 'SecretAvcC' });
    expect(file.includes('SecretAvcC')).toBe(true);

    expect((await rebuildVideo(file)).includes('SecretAvcC')).toBe(false);
  });

  it('extra bytes after the sound settings stay behind', async () => {
    const file = await makeVideo(clip, { audioTail: 'SecretAac' });
    expect(file.includes('SecretAac')).toBe(true);

    expect((await rebuildVideo(file)).includes('SecretAac')).toBe(false);
  });
});
