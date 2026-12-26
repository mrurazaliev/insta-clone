import { Clapperboard } from 'lucide-react';
import { useT } from '@/shared/lib/i18n/use-t';
import type { PostCard } from './api';
import { nameTag } from './story-frame';

// Behind a post: the site cannot read the colours of a picture from the storage (plan 011, D5).
export const colorOfPost = '#262626';

type Props = { post: PostCard; onLoad?: () => void; onError?: () => void };

// A post in the frame of a Story: its first picture and whose it is. It is as big as the buttons of the viewer leave place for.
export function PostInStory({ post: { username, photo, isVideo }, ...props }: Props) {
  const t = useT();

  return (
    <div data-post className="relative flex w-min flex-col overflow-hidden rounded-lg bg-white text-black shadow-md">
      {/* eslint-disable-next-line @next/next/no-img-element -- a private link that changes */}
      <img
        {...props}
        src={photo}
        alt={t(isVideo ? 'story.video' : 'story.photo', { username })}
        draggable={false}
        className="max-h-[60cqh] max-w-[84cqw]"
      />
      {isVideo && <Clapperboard aria-hidden className="absolute top-2 right-2 size-5 text-white drop-shadow" />}
      {/* a long name does not make the post wider than its picture */}
      <span className="w-0 min-w-full truncate px-3 py-2 text-sm font-semibold">{nameTag(username)}</span>
    </div>
  );
}

// The place of a post, in the middle of the frame. Presses beside the post reach what is under it.
export const PostPlace = ({ children }: { children: React.ReactNode }) => (
  <div className="pointer-events-none absolute inset-0 z-1 flex items-center justify-center [container-type:size]">{children}</div>
);
