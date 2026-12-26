import { expect, it } from 'vitest';
import { archiveSlides } from '@/features/archive/slides';

it('[016-AC26] a photo with a video is shown as a video, a photo without one stays a picture', () => {
  const slides = archiveSlides({
    photos: ['cover.jpg', 'still.jpg'],
    videos: [{ link: 'clip.mp4', hasSound: true }, null],
    video: null,
  });

  expect(slides).toEqual([
    { photo: 'cover.jpg', video: { link: 'clip.mp4', hasSound: true } },
    { photo: 'still.jpg', video: null },
  ]);
});

it('[016-AC26] a Reel is shown as its video', () => {
  const slides = archiveSlides({
    photos: ['cover.jpg'],
    videos: [null],
    video: { link: 'reel.mp4', hasSound: true },
  });

  expect(slides).toEqual([{ photo: 'cover.jpg', video: { link: 'reel.mp4', hasSound: true } }]);
});
