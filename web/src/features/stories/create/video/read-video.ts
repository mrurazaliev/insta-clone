import { BlobSource, CanvasSink, Input, MP4, QTFF, WEBM } from 'mediabunny';
import { drawJpeg, type OpenedPhoto } from '@/shared/lib/photo-file';
import type { ChosenVideo, FileProblem } from '../draft';
import { canMakeSound, canMakeVideo, preparedSize, timesOf } from './video-rules';

const maxWeight = 200 * 1024 * 1024;
// 60 full seconds: 60.9 fits
const tooLong = 61;

export const openInput = (file: File) => new Input({ formats: [MP4, QTFF, WEBM], source: new BlobSource(file) });

// Opens a chosen video with its first frame, or says why it does not suit.
export async function readVideo(file: File): Promise<(OpenedPhoto & { video: ChosenVideo }) | FileProblem> {
  const input = openInput(file);
  try {
    if (!(await input.canRead())) return 'type';
    if (file.size > maxWeight) return 'videoWeight';
    const video = await input.getPrimaryVideoTrack();
    // only sound, or a photo in the same kind of file
    if (!video) return 'type';

    const sound = await input.getPrimaryAudioTrack();
    if ((await timesOf(video, sound)).length >= tooLong) return 'videoLength';
    const size = await preparedSize(video);
    if (!(await canMakeVideo(size))) return 'noVideo';
    if (!(await video.canDecode())) return 'broken';

    const first = await new CanvasSink(video, { ...size, fit: 'fill' }).getCanvas(await video.getFirstTimestamp());
    if (!first) return 'broken';
    const cover = await drawJpeg(size.width, size.height, (canvas) => canvas.drawImage(first.canvas, 0, 0));
    const losesSound = sound !== null && !(await canMakeSound(sound));
    return { preview: URL.createObjectURL(cover), ...size, video: { url: URL.createObjectURL(file), cover, losesSound } };
  } finally {
    input.dispose();
  }
}
