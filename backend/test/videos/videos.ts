import { readFileSync } from 'node:fs';
import {
  BufferSource,
  BufferTarget,
  EncodedAudioPacketSource,
  EncodedPacket,
  EncodedPacketSink,
  EncodedVideoPacketSource,
  Input,
  MP4,
  Mp4OutputFormat,
  Output,
  TextSubtitleSource,
  type InputTrack,
  type MetadataTags,
  type Rotation,
} from 'mediabunny';

// The clips were made by Chromium. clip.mp4 has 10 pictures of 144 × 256 px and a second of sound,
// the others have one picture. `largest` is exactly 720 × 1280 px, the too large ones have 2 px more.
const read = (name: string) => readFileSync(new URL(name, import.meta.url));

export const clip = read('clip.mp4');
export const largest = read('largest.mp4');
export const tooWide = read('too-wide.mp4');
export const tooTall = read('too-tall.mp4');
export const vp9 = read('vp9.mp4');
export const webm = read('clip.webm');

async function readTrack<T extends InputTrack>(track: T | null) {
  if (!track) return null;
  const packets: EncodedPacket[] = [];
  for await (const packet of new EncodedPacketSink(track).packets()) packets.push(packet);
  return { track, packets };
}

// everything that is in a video
export async function openVideo(file: Buffer) {
  const input = new Input({ formats: [MP4], source: new BufferSource(file) });
  const pictures = (await readTrack(await input.getPrimaryVideoTrack()))!;
  const sound = await readTrack(await input.getPrimaryAudioTrack());
  return { input, pictures, sound };
}

type Changes = {
  // how many seconds each picture is shown: the first picture of the file is repeated that many times
  pictures?: number[];
  // when each piece of sound starts, in seconds
  sound?: number[];
  // what the header says about the size of the picture
  header?: { codedWidth: number; codedHeight: number };
  // changes the bytes of the first picture
  data?: (data: Uint8Array) => Uint8Array;
  rotation?: Rotation;
  name?: string;
  tags?: MetadataTags;
  subtitles?: string;
  secondPicture?: boolean;
  onlySound?: boolean;
  // bytes glued to the decoder settings, where a sender can hide a title or a place
  videoTail?: string;
  audioTail?: string;
};

// A video put together from the pictures and the sound of another one.
export async function makeVideo(file: Buffer, changes: Changes = {}) {
  const { pictures, sound } = await openVideo(file);
  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat(), target });
  output.setMetadataTags(changes.tags ?? {});

  const picturesTo = Array.from({ length: changes.onlySound ? 0 : changes.secondPicture ? 2 : 1 }, () => {
    const source = new EncodedVideoPacketSource('avc');
    output.addVideoTrack(source, { rotation: changes.rotation, name: changes.name });
    return source;
  });
  const soundTo = new EncodedAudioPacketSource('aac');
  if (sound) output.addAudioTrack(soundTo);
  const subtitles = new TextSubtitleSource('webvtt');
  if (changes.subtitles) output.addSubtitleTrack(subtitles);
  await output.start();

  const first = pictures.packets[0]!;
  let start = 0;
  const shown = changes.pictures?.map((duration) => {
    const picture = first.clone({ timestamp: start, duration });
    start += duration;
    return picture;
  });
  const decoderConfig = { ...(await pictures.track.getDecoderConfig())!, ...changes.header };
  if (changes.videoTail) decoderConfig.description = Buffer.concat([Buffer.from(decoderConfig.description ?? []), Buffer.from(changes.videoTail, 'latin1')]);
  for (const source of picturesTo) {
    for (const [i, picture] of (shown ?? pictures.packets).entries()) {
      const data = i === 0 && changes.data ? changes.data(picture.data) : picture.data;
      await source.add(picture.clone({ data }), { decoderConfig });
    }
  }

  if (sound) {
    const decoderConfig = { ...(await sound.track.getDecoderConfig())! };
    if (changes.audioTail) decoderConfig.description = Buffer.concat([Buffer.from(decoderConfig.description ?? []), Buffer.from(changes.audioTail, 'latin1')]);
    const config = { decoderConfig };
    const pieces = changes.sound?.map((timestamp) => sound.packets[0]!.clone({ timestamp })) ?? sound.packets;
    for (const piece of pieces) await soundTo.add(piece, config);
  }
  if (changes.subtitles) await subtitles.add(changes.subtitles);

  await output.finalize();
  return Buffer.from(target.buffer!);
}

// One more piece in front of a picture: its length, its kind and what is in it.
export function withPiece(kind: number, content: string) {
  return (picture: Uint8Array) => {
    const head = Buffer.alloc(5);
    head.writeUInt32BE(content.length + 1);
    head[4] = kind;
    return Buffer.concat([head, Buffer.from(content), picture]);
  };
}

// The header of every track says that it lasts this many of its own units of time.
export function sayingItLasts(file: Buffer, units: number) {
  const changed = Buffer.from(file);
  for (let at = changed.indexOf('mdhd'); at !== -1; at = changed.indexOf('mdhd', at + 1)) changed.writeUInt32BE(units, at + 20);
  return changed;
}

// too-wide.mp4 is 722 px because 7 pairs of colour points are cut from 736. One more pair makes 720 px shown, 736 unpacked.
export function cropToShown720(file: Buffer) {
  const copy = Buffer.from(file);
  const sps = Buffer.from('67640c20ac18d0170143c4737010d01078442350', 'hex');
  const at = copy.indexOf(sps);
  if (at < 0) throw new Error('SPS not found');
  copy[at + 11] = 0xf3;
  return copy;
}

// The file weighs exactly this much, thanks to an empty box at its end.
export function ofWeight(file: Buffer, weight: number) {
  const box = Buffer.alloc(weight - file.length);
  box.writeUInt32BE(box.length);
  box.write('free', 4);
  return Buffer.concat([file, box]);
}
