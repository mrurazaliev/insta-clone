import { setImmediate } from 'node:timers/promises';
import {
  BufferSource,
  BufferTarget,
  EncodedAudioPacketSource,
  EncodedPacketSink,
  Input,
  MP4,
  Mp4OutputFormat,
  OGG,
  Output,
  WEBM,
  WebMOutputFormat,
  type InputAudioTrack,
} from 'mediabunny';
import { ApiError } from '../../middlewares/errors.js';
import { cleanSoundSettings } from './rebuildVideo.js';

const maxWeight = 10 * 1024 * 1024;
// seconds; the site stops at 5 minutes, and the last piece can be late
const shortest = 1;
const longest = 302;
// 5 minutes have 15 000 pieces at most in the browsers we know
const maxPackets = 40_000;

// The two sounds that browsers record, each with the file it goes into (ADR-0017).
const kinds = {
  opus: { type: 'audio/webm', newFormat: () => new WebMOutputFormat(), clean: cleanOpusSettings },
  aac: { type: 'audio/mp4', newFormat: () => new Mp4OutputFormat(), clean: cleanSoundSettings },
};

// Only the sound goes into a new file, as it is. The title, the place and everything else stays behind.
export async function rebuildVoice(file: Buffer) {
  if (file.length > maxWeight) throw new ApiError('voice_rejected');

  const input = new Input({ formats: [WEBM, OGG, MP4], source: new BufferSource(file) });
  try {
    const [track, ...others] = await input.getTracks();
    if (!track?.isAudioTrack() || others.length > 0) throw new Error('Not only sound');
    return await copy(track);
  } catch {
    throw new ApiError('voice_rejected');
  } finally {
    input.dispose();
  }
}

async function copy(track: InputAudioTrack) {
  const codec = await track.getCodec();
  if (codec !== 'opus' && codec !== 'aac') throw new Error('Another sound');
  const { type, newFormat, clean } = kinds[codec];
  const settings = (await track.getDecoderConfig())!;
  const decoderConfig = { ...settings, description: clean(settings.description as Uint8Array) };

  const target = new BufferTarget();
  const output = new Output({ format: newFormat(), target });
  const sound = new EncodedAudioPacketSource(codec);
  output.addAudioTrack(sound);
  await output.start();

  let count = 0;
  let start: number | undefined;
  let length = 0;
  for await (const packet of new EncodedPacketSink(track).packets()) {
    // some recordings do not begin at zero
    start ??= packet.timestamp;
    const timestamp = packet.timestamp - start;
    length = Math.max(length, timestamp + packet.duration);
    if (length > longest || ++count > maxPackets || packet.data.length === 0) throw new Error('Too long or damaged');
    await sound.add(packet.clone({ timestamp }), { decoderConfig });
    // other requests are answered in between
    if (count % 100 === 0) await setImmediate();
  }
  if (length < shortest) throw new Error('Too short');

  await output.finalize();
  return { sound: Buffer.from(target.buffer!), type, seconds: Math.floor(length) };
}

// The head of Opus (RFC 7845, 5.1) without what can be written after it: one or two channels need 19 bytes.
function cleanOpusSettings(description: Uint8Array) {
  const isPlain = Buffer.from(description).toString('latin1', 0, 8) === 'OpusHead' && description.length >= 19 && description[18] === 0;
  if (!isPlain) throw new Error('Unknown settings');
  return Buffer.from(description.subarray(0, 19));
}
