import { canEncodeAudio, canEncodeVideo, Quality, type InputAudioTrack, type InputVideoTrack } from 'mediabunny';

// the server checks the result in backend/src/lib/video/rebuildVideo.ts
export const maxResult = 10 * 1024 * 1024;
const maxWidth = 720;
const maxHeight = 1280;

export const soundOptions = { numberOfChannels: 2, sampleRate: 48_000, quality: new Quality({ bitrate: 96_000 }) };

// The size of the prepared video: the whole picture upright, never larger than it was. H.264 needs even sides.
export async function preparedSize(video: InputVideoTrack) {
  const [width, height] = [await video.getDisplayWidth(), await video.getDisplayHeight()];
  const scale = Math.min(1, maxWidth / width, maxHeight / height);
  const even = (side: number) => Math.max(2, Math.floor((side * scale) / 2) * 2);
  return { width: even(width), height: even(height) };
}

export const canMakeVideo = (size: { width: number; height: number }) => canEncodeVideo('avc', size);

export const canMakeSound = async (sound: InputAudioTrack) => (await sound.canDecode()) && (await canEncodeAudio('aac', soundOptions));

// When the video starts and how long it lasts, in seconds.
export async function timesOf(video: InputVideoTrack, sound: InputAudioTrack | null) {
  const tracks = sound ? [video, sound] : [video];
  const start = Math.max(0, Math.min(...(await Promise.all(tracks.map((track) => track.getFirstTimestamp())))));
  const end = Math.max(...(await Promise.all(tracks.map((track) => track.computeDuration()))));
  // a difference of fractions can be a little less than a whole second
  return { start, length: Number((end - start).toFixed(6)) };
}
