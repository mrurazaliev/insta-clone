import { CanvasSink } from 'mediabunny';
import type { FileProblem } from '@/features/stories/create/draft';
import { openInput, readVideo } from '@/features/stories/create/video/read-video';
import { preparedSize, timesOf } from '@/features/stories/create/video/video-rules';
import { drawJpeg } from '@/shared/lib/photo-file';

export type ReelProblem = FileProblem | 'horizontal';

export type ChosenReel = {
  file: File;
  // address of the file itself
  url: string;
  // the first frame
  cover: Blob;
  hasSound: boolean;
  // it has sound, but this browser cannot prepare it
  losesSound: boolean;
  // of the pictures, in seconds
  length: number;
};

// Opens a chosen video as a Story does, or says why it does not suit. A Reel has to be upright too.
export async function readReel(file: File): Promise<ChosenReel | ReelProblem> {
  const opened = await readVideo(file);
  if (typeof opened === 'string') return opened;
  const { preview, width, height, video } = opened;
  // the window shows the cover, which can be another frame
  URL.revokeObjectURL(preview);
  if (height <= width) {
    URL.revokeObjectURL(video.url);
    return 'horizontal';
  }

  const input = openInput(file);
  try {
    const { length } = await timesOf((await input.getPrimaryVideoTrack())!, null);
    return { file, ...video, length, hasSound: (await input.getPrimaryAudioTrack()) !== null };
  } finally {
    input.dispose();
  }
}

// The frame that is shown this many seconds after the start.
export async function drawFrame(file: File, at: number) {
  const input = openInput(file);
  try {
    const video = (await input.getPrimaryVideoTrack())!;
    const size = await preparedSize(video);
    const frame = await new CanvasSink(video, { ...size, fit: 'fill' }).getCanvas((await video.getFirstTimestamp()) + at);
    if (!frame) throw new Error('there is no such frame');
    return await drawJpeg(size.width, size.height, (canvas) => canvas.drawImage(frame.canvas, 0, 0));
  } finally {
    input.dispose();
  }
}
