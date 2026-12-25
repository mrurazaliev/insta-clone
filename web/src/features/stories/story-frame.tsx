import { cn } from '@/shared/lib/utils';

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
