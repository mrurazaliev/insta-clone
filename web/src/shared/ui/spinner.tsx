'use client';

import { useT } from '@/shared/lib/i18n/use-t';
import { cn } from '@/shared/lib/utils';

const strokes = 12;

type Props = {
  className?: string;
  // what a screen reader says in place of «Loading»
  label?: string;
  // a label that changes many times a second is not read aloud each time
  quiet?: boolean;
};

// Something is loading: short strokes in a circle, which fade one after another.
export function Spinner({ className, label, quiet }: Props) {
  const t = useT();

  return (
    <span
      role="status"
      aria-label={label ? undefined : t('loading')}
      aria-live={quiet ? 'off' : undefined}
      className={cn('relative block size-8 shrink-0 text-muted-foreground', className)}
    >
      {label && <span className="sr-only">{label}</span>}
      {/* it turns by one stroke at a time, so the strokes seem to stand and fade */}
      <svg
        aria-hidden
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        className="size-full animate-[spin_1s_steps(12)_infinite] motion-reduce:animate-none"
      >
        {Array.from({ length: strokes }, (_, index) => (
          <line key={index} x1="12" y1="2" x2="12" y2="6" opacity={(index + 1) / strokes} transform={`rotate(${index * (360 / strokes)} 12 12)`} />
        ))}
      </svg>
    </span>
  );
}
