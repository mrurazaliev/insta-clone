import { BufferTarget, Conversion, Mp4OutputFormat, Output, Quality, type Input } from 'mediabunny';
import { openInput } from './read-video';
import { canMakeSound, maxResult, preparedSize, soundOptions, timesOf } from './video-rules';

const maxRate = 30;
// more bits a second than this are not seen on such a small picture
const maxBitrate = 2_500_000;
// how much of the 10 MB is asked for: browsers do not keep to it exactly (ADR-0014)
const caution = 0.8;
// each next try asks for less
const tries = [1, 0.6, 0.3];
// The last sound can last a little longer than the picture, and 61 seconds would be too long for the server.
const maxLength = 60.9;

// Makes of a chosen video the one that the server takes: MP4 with H.264 and AAC, up to 10 MB.
// The sound is left out when the browser cannot make it or `withSound` is false. Throws when nothing came out or `signal` stopped it.
export async function prepareVideo(file: File, signal: AbortSignal, onPercent: (percent: number) => void, withSound = true) {
  const input = openInput(file);
  try {
    for (const share of tries) {
      const result = await convert(input, share, signal, onPercent, withSound);
      if (result.byteLength <= maxResult) return new Blob([result], { type: 'video/mp4' });
    }
    throw new Error('the video is still too heavy');
  } finally {
    input.dispose();
  }
}

async function convert(input: Input, share: number, signal: AbortSignal, onPercent: (percent: number) => void, withSound: boolean) {
  const video = (await input.getPrimaryVideoTrack())!;
  const sound = withSound ? await input.getPrimaryAudioTrack() : null;
  const { start, length } = await timesOf(video, sound);
  const bitrate = Math.round(Math.min(maxBitrate, (maxResult * 8 * caution) / length) * share);
  const { averagePacketRate } = await video.computePacketStats(100);

  const target = new BufferTarget();
  const conversion = await Conversion.init({
    input,
    output: new Output({ format: new Mp4OutputFormat(), target }),
    tracks: 'primary',
    trim: { start, end: start + Math.min(length, maxLength) },
    // the title, the place and the camera stay with the author
    tags: {},
    video: {
      ...(await preparedSize(video)),
      fit: 'fill',
      codec: 'avc',
      quality: new Quality({ bitrate }),
      frameRate: averagePacketRate > maxRate ? maxRate : undefined,
      forceTranscode: true,
      allowTransformationMetadata: false,
    },
    audio: sound && (await canMakeSound(sound)) ? { ...soundOptions, codec: 'aac', forceTranscode: true } : { discard: true },
    showWarnings: false,
  });
  conversion.onProgress = (progress) => onPercent(Math.floor(progress * 100));

  const stop = () => void conversion.cancel();
  signal.addEventListener('abort', stop);
  try {
    signal.throwIfAborted();
    onPercent(0);
    await conversion.execute();
  } finally {
    signal.removeEventListener('abort', stop);
  }
  return target.buffer!;
}
