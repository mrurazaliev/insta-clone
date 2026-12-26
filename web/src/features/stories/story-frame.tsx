import { cn } from '@/shared/lib/utils';
import type { Mention } from './api';

type Props = {
  // of the empty place around the picture
  color: string;
  className?: string;
  children: React.ReactNode;
};

// The place where a Story is shown, 9:16. The window of a new Story and the viewer have the same one,
// so everybody sees what the author saw (plan 010, D8).
export function StoryFrame({ color, className, children }: Props) {
  return (
    <div style={{ backgroundColor: color }} className={cn('relative aspect-9/16 overflow-hidden', className)}>
      {children}
    </div>
  );
}

// The whole picture, with the empty place around it.
type PictureProps = { src: string; alt: string; onLoad?: () => void; onError?: () => void };

export function StoryPicture({ alt, ...props }: PictureProps) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a file in the memory of the browser, or a private link that changes
    <img {...props} alt={alt} draggable={false} className="absolute inset-0 size-full object-contain" />
  );
}

// The place of stickers above the picture. Their letters are measured in parts of its width, so they
// take the same part of the frame at every width. Clicks go through it to what is under it.
export function StickerLayer({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn('@container pointer-events-none absolute inset-0', className)}>{children}</div>;
}

export const nameTag = (username: string) => `@${username}`;

// «@name» with its centre where the author has put it; `children` stand in place of the plain name.
export function Sticker({ mention: { username, x, y }, className, children, ...props }: React.ComponentProps<'div'> & { mention: Mention }) {
  return (
    <div
      {...props}
      style={{ left: `${x}%`, top: `${y}%` }}
      className={cn(
        'absolute w-max max-w-9/10 -translate-1/2 rounded-[2cqw] bg-white px-[2cqw] py-[1cqw] text-center text-[5cqw] leading-tight font-semibold wrap-anywhere text-black shadow-md',
        className,
      )}
    >
      {children ?? nameTag(username)}
    </div>
  );
}
