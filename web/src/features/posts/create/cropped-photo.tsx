import { ratios, type Shape } from '@/shared/lib/photo-shapes';
import { isPlain } from '@/shared/lib/photo-look';
import { visiblePart } from '@/shared/lib/crop';
import type { Photo } from './draft';
import { LookedPhoto } from './looked-photo';

// The part of the photo that will be in the post; a video is whole, with black sides. It fills its parent, which has the same shape.
export function CroppedPhoto({ photo, shape }: { photo: Photo; shape: Shape }) {
  if (photo.video) {
    // eslint-disable-next-line @next/next/no-img-element -- a frame of a file of this device
    return <img src={photo.preview} alt="" draggable={false} className="pointer-events-none size-full bg-black object-contain" />;
  }

  // what stands under it is seen until the look is drawn
  const looked = !isPlain(photo.look) && <LookedPhoto photo={photo} shape={shape} />;
  const part = visiblePart(photo, ratios[shape], photo.crop);
  const percent = (value: number, of: number) => `${(value / of) * 100}%`;

  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element -- a photo in the memory of the browser */}
      <img
        src={photo.preview}
        alt=""
        draggable={false}
        className="pointer-events-none absolute max-w-none"
        style={{
          width: percent(photo.width, part.width),
          height: percent(photo.height, part.height),
          left: percent(-part.x, part.width),
          top: percent(-part.y, part.height),
        }}
      />
      {looked}
    </>
  );
}
