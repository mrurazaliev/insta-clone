import { setImmediate } from 'node:timers/promises';
import {
  BufferSource,
  BufferTarget,
  EncodedAudioPacketSource,
  EncodedPacketSink,
  EncodedVideoPacketSource,
  Input,
  Logging,
  LogLevel,
  MP4,
  Mp4OutputFormat,
  Output,
  type EncodedPacket,
  type InputAudioTrack,
  type InputTrack,
  type InputVideoTrack,
} from 'mediabunny';
import { ApiError } from '../../middlewares/errors.js';
import { cleanSettings, readPicture, readSettings, type Size } from './h264.js';

// a damaged file is an answer to its sender, not news for our log
Logging.level = LogLevel.Silent;

const maxVideoWeight = 10 * 1024 * 1024;
const maxWidth = 720;
const maxHeight = 1280;
// 60 full seconds: 60.9 fits
const tooLong = 61;
// A minute has about 1800 pictures and 5600 pieces of sound at most. Millions of tiny ones would fill the memory.
const maxPackets = 10_000;
// seconds, less than one picture or piece of sound lasts
const slip = 0.01;

// Why a file was not accepted: not such a video, too heavy, too large a picture, too long, damaged.
export class VideoRejected extends ApiError {
  constructor(readonly reason: 'type' | 'weight' | 'size' | 'length' | 'broken') {
    super('video_rejected', { reason });
  }
}

// Only the pictures and the sound go into a new file, as they are. The title, the place, the camera
// and other tracks stay behind (ADR-0014).
export async function rebuildVideo(file: Buffer) {
  if (!isMp4(file)) throw new VideoRejected('type');
  if (file.length > maxVideoWeight) throw new VideoRejected('weight');

  const input = new Input({ formats: [MP4], source: new BufferSource(file) });
  try {
    return await copy(input);
  } catch (err) {
    throw err instanceof VideoRejected ? err : new VideoRejected('broken');
  } finally {
    input.dispose();
  }
}

// The first bytes, as with a photo. A MOV begins in the same way but calls itself "qt".
function isMp4(file: Buffer) {
  const start = file.toString('latin1', 4, 12);
  return start.startsWith('ftyp') && start !== 'ftypqt  ';
}

async function copy(input: Input) {
  const [video, ...otherVideos] = await input.getVideoTracks();
  const [audio, ...otherAudios] = await input.getAudioTracks();
  if (!video || otherVideos.length > 0 || otherAudios.length > 0) throw new VideoRejected('type');
  if ((await video.getCodec()) !== 'avc' || (audio && (await audio.getCodec()) !== 'aac')) throw new VideoRejected('type');

  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat(), target });
  const pictures = new EncodedVideoPacketSource('avc');
  const sound = new EncodedAudioPacketSource('aac');
  output.addVideoTrack(pictures, { rotation: await video.getRotation() });
  if (audio) output.addAudioTrack(sound);
  await output.start();

  await copyPictures(video, pictures);
  if (audio) await copySound(audio, sound);

  await output.finalize();
  return Buffer.from(target.buffer!);
}

async function copyPictures(track: InputVideoTrack, to: EncodedVideoPacketSource) {
  const { codec, colorSpace, description: raw } = (await track.getDecoderConfig())!;
  const description = cleanSettings(raw as Uint8Array);
  const { lengthSize, size, sizes } = readSettings(description);
  const turned = (await track.getRotation()) % 180 !== 0;
  checkSizes(sizes, turned);

  // the header can lie about the size, the settings of the pictures cannot: a player goes by them
  const decoderConfig = { codec, colorSpace, description, codedWidth: size.width, codedHeight: size.height };
  for await (const packet of packetsOf(track)) {
    const picture = readPicture(packet.data, lengthSize);
    checkSizes(picture.sizes, turned);
    await to.add(packet.clone({ data: picture.data, type: picture.isKey ? 'key' : 'delta' }), { decoderConfig });
  }
}

async function copySound(track: InputAudioTrack, to: EncodedAudioPacketSource) {
  const decoderConfig = (await track.getDecoderConfig())!;
  const cleaned = { ...decoderConfig, description: cleanSoundSettings(decoderConfig.description as Uint8Array) };
  for await (const packet of packetsOf(track)) await to.add(packet, { decoderConfig: cleaned });
}

function checkSizes(sizes: Size[], turned: boolean) {
  // shown size is 720 × 1280; a decoder may unpack one extra 16 px block, not a huge frame
  for (const size of sizes) {
    const [width, height, unpackedWidth, unpackedHeight] = turned
      ? [size.height, size.width, size.unpackedHeight, size.unpackedWidth]
      : [size.width, size.height, size.unpackedWidth, size.unpackedHeight];
    if (width > maxWidth || height > maxHeight || unpackedWidth > maxWidth + 16 || unpackedHeight > maxHeight + 16) {
      throw new VideoRejected('size');
    }
  }
}

// Our site always writes AAC-LC in two bytes. Anything else can hide a title or a place.
export function cleanSoundSettings(description: Uint8Array) {
  if (description.length < 2) throw new VideoRejected('broken');
  const [first, second] = description;
  const sampleRate = ((first! & 7) << 1) | (second! >> 7);
  const channels = (second! >> 3) & 15;
  if (first! >> 3 !== 2 || sampleRate > 12 || (channels !== 1 && channels !== 2) || (second! & 7) !== 0) {
    throw new VideoRejected('broken');
  }
  return Buffer.from(description.subarray(0, 2));
}

// All packets of a track. How long it lasts is counted from them and has to be what the header says:
// in a file that was cut off the last ones are missing.
async function* packetsOf(track: InputTrack): AsyncGenerator<EncodedPacket> {
  let count = 0;
  let end = 0;
  for await (const packet of new EncodedPacketSink(track).packets()) {
    // a sum of fractions can be a little less than a whole second
    end = Math.max(end, Number((packet.timestamp + packet.duration).toFixed(6)));
    if (end >= tooLong) throw new VideoRejected('length');
    if (++count > maxPackets || packet.data.length === 0) throw new VideoRejected('broken');
    // other requests are answered in between
    if (count % 100 === 0) await setImmediate();
    yield packet;
  }

  const declared = await track.getDurationFromMetadata();
  if (declared === null || Math.abs(declared - end) > slip) throw new VideoRejected('broken');
}
