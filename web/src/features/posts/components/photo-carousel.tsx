'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useRef, useState } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { cn } from '@/shared/lib/utils';
import type { Post } from '../api';
import { ratios } from '@/shared/lib/photo-shapes';
import { PostPhoto } from './post-photo';
import { PostVideo } from './post-video';

// how close the person is to the post: they have seen it, it is the next one, or it is further
export type Near = 'seen' | 'next' | 'far';

// a shorter move of a finger is not a swipe
const swipe = 50;

type Props = {
  post: Post;
  near: Near;
  fit?: boolean;
  // videos have no sound and no button for it
  silent?: boolean;
};

// One photo or video at a time. The others stand in a row beside it and the row moves.
// With `fit` a photo is never higher than the box around it, or than the screen of a phone.
export function PhotoCarousel({ post, near, fit, silent = false }: Props) {
  const t = useT();
  const box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(0);
  const [furthest, setFurthest] = useState(0);
  // where the finger came down and how far it has moved
  const [finger, setFinger] = useState<{ start: number; moved: number }>();

  const total = post.photos.length;
  const last = total - 1;
  // only what is seen and the nearest next photo, downloads are limited (005-AC48)
  const toLoad = { seen: furthest + 2, next: 1, far: 0 }[near];

  const ratio = ratios[post.shape];
  // below several photos there are dots, 1.125rem high
  const size = {
    aspectRatio: ratio,
    width: fit ? `min(100cqw, (100cqh - ${total > 1 ? '1.125rem' : '0px'}) * ${ratio})` : undefined,
  };

  const show = (index: number) => {
    if (index < 0 || index > last) return;
    setOpen(index);
    setFurthest(Math.max(furthest, index));
    // what was pressed disappears on the first and the last photo, or is on the slide that has gone: keep the focus here
    const pressed = document.activeElement;
    if (box.current?.contains(pressed) && (index === 0 || index === last || pressed?.closest('[data-slide]'))) box.current.focus();
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'ArrowLeft') show(open - 1);
    else if (event.key === 'ArrowRight') show(open + 1);
    else return;
    event.preventDefault();
  };

  const onPointerUp = () => {
    if (finger && Math.abs(finger.moved) >= swipe) show(finger.moved < 0 ? open + 1 : open - 1);
    setFinger(undefined);
  };

  const slide = (index: number) =>
    post.videos[index] ? (
      <PostVideo post={post} index={index} load={index < toLoad} isOpen={index === open} silent={silent} />
    ) : (
      <PostPhoto post={post} index={index} load={index < toLoad} />
    );

  if (total === 1) {
    return (
      <div data-slide className="mx-auto" style={size}>
        {slide(0)}
      </div>
    );
  }

  const button =
    'absolute top-1/2 -translate-y-1/2 rounded-full bg-black/60 p-1 text-white outline-none hover:bg-black/80 focus-visible:ring-2 focus-visible:ring-white';

  return (
    <>
      <div
        ref={box}
        role="group"
        tabIndex={0}
        aria-label={t(post.videos[open] ? 'post.video' : 'post.photo', { n: open + 1, total, username: post.author })}
        onKeyDown={onKeyDown}
        onPointerDown={(event) => {
          if (event.pointerType !== 'mouse' && event.isPrimary) setFinger({ start: event.clientX, moved: 0 });
        }}
        onPointerMove={(event) => {
          if (finger && event.isPrimary) setFinger({ ...finger, moved: event.clientX - finger.start });
        }}
        onPointerUp={onPointerUp}
        // the browser took the finger for scrolling the page
        onPointerCancel={() => setFinger(undefined)}
        className="relative mx-auto touch-pan-y overflow-hidden outline-none focus-visible:ring-2 focus-visible:ring-ring"
        style={size}
      >
        <div
          className={cn('flex size-full', !finger && 'transition-transform duration-300 motion-reduce:transition-none')}
          style={{ transform: `translateX(calc(${-open * 100}% + ${finger?.moved ?? 0}px))` }}
        >
          {post.photos.map((_, index) => (
            <div key={index} data-slide inert={index !== open} className="size-full shrink-0">
              {slide(index)}
            </div>
          ))}
        </div>

        {open > 0 && (
          <button type="button" aria-label={t('post.previousPhoto')} title={t('post.previousPhoto')} onClick={() => show(open - 1)} className={cn(button, 'left-2')}>
            <ChevronLeft aria-hidden className="size-5" />
          </button>
        )}
        {open < last && (
          <button type="button" aria-label={t('post.nextPhoto')} title={t('post.nextPhoto')} onClick={() => show(open + 1)} className={cn(button, 'right-2')}>
            <ChevronRight aria-hidden className="size-5" />
          </button>
        )}
      </div>

      <div aria-hidden className="flex justify-center gap-1 pt-3">
        {post.photos.map((_, index) => (
          <span key={index} data-open={index === open} className="size-1.5 rounded-full bg-muted-foreground/40 data-[open=true]:bg-primary" />
        ))}
      </div>
    </>
  );
}
