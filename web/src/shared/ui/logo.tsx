import { Grand_Hotel } from 'next/font/google';
import { cn } from '@/shared/lib/utils';

// Our own drawing and an open-licence font: no original logo files.
const script = Grand_Hotel({ weight: '400', subsets: ['latin'] });
// never the name of the original (R-092)
const name = 'Insta Clone';

export function Wordmark({ className }: { className?: string }) {
  return <span className={cn(script.className, 'text-3xl leading-none', className)}>{name}</span>;
}

export function LogoIcon({ className }: { className?: string }) {
  return (
    <span title={name} className={cn('block size-6', className)}>
      <svg
        role="img"
        aria-label={name}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className="size-full"
      >
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17" cy="7" r="1" fill="currentColor" />
      </svg>
    </span>
  );
}
