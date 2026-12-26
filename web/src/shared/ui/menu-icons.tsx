import { cn } from '@/shared/lib/utils';

// Our own simple drawings for the menu. `filled` is for the section that is open.
export type MenuIconProps = { filled?: boolean; className?: string };

type DrawingProps = MenuIconProps & { children: React.ReactNode };

function Drawing({ filled = false, className, children }: DrawingProps) {
  return (
    <svg
      aria-hidden
      data-filled={filled}
      viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn('size-6 shrink-0', className)}
    >
      {children}
    </svg>
  );
}

// what is drawn over a filled shape takes the colour of the page
const over = (filled?: boolean) => (filled ? 'fill-background stroke-background' : 'fill-current');

export const HomeIcon = (props: MenuIconProps) => (
  <Drawing {...props}>
    <path d="M3 10.6a2 2 0 0 1 .7-1.5l7-6a2 2 0 0 1 2.6 0l7 6a2 2 0 0 1 .7 1.5V21h-6v-5a3 3 0 0 0-6 0v5H3z" />
  </Drawing>
);

export const ReelsIcon = (props: MenuIconProps) => (
  <Drawing {...props}>
    <rect x="3" y="3" width="18" height="18" rx="5" />
    <path d="M10 9v6l5-3z" strokeWidth={1.5} className={over(props.filled)} />
  </Drawing>
);

export const MessagesIcon = (props: MenuIconProps) => (
  <Drawing {...props}>
    <path d="M4 4h16a1 1 0 0 1 .9 1.5l-8 14.3a1 1 0 0 1-1.8-.2L8.8 12 3.3 5.7A1 1 0 0 1 4 4z" />
    <path d="M9 12l11.3-7.2" className={cn(props.filled && 'stroke-background')} />
  </Drawing>
);

export const SearchIcon = ({ filled, ...props }: MenuIconProps) => (
  <Drawing {...props} filled={filled}>
    <g fill="none" strokeWidth={filled ? 3 : 2}>
      <circle cx="10.5" cy="10.5" r="7.5" />
      <path d="M16 16l5.5 5.5" />
    </g>
  </Drawing>
);

export const HeartIcon = (props: MenuIconProps) => (
  <Drawing {...props}>
    <path d="M12 20.5C7 16.8 2.5 13.2 2.5 8.7A5 5 0 0 1 7.5 3.5c1.9 0 3.5 1 4.5 2.7 1-1.7 2.6-2.7 4.5-2.7a5 5 0 0 1 5 5.2c0 4.5-4.5 8.1-9.5 11.8z" />
  </Drawing>
);

// two cards, a photo and a video
export const CreateIcon = (props: MenuIconProps) => (
  <Drawing {...props}>
    <path d="M7 15.5H6A3.5 3.5 0 0 1 2.5 12V6A3.5 3.5 0 0 1 6 2.5h6A3.5 3.5 0 0 1 15.5 6" />
    <path d="M3 11.5l2.5-2.3L7 10.5" />
    <rect x="9.5" y="9.5" width="12" height="12" rx="3.5" />
    <path d="M14.3 13.8v3.4l2.8-1.7z" strokeWidth={1.5} className="fill-current" />
  </Drawing>
);
