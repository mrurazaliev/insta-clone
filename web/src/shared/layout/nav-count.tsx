import { cn } from '@/shared/lib/utils';

type Props = { n: number; label: string; className?: string };

// The number at a section of the menu; screen readers hear `label`. Zero is not shown.
export function NavCount({ n, label, className }: Props) {
  if (!n) return null;

  return (
    <>
      <span
        aria-hidden
        // over the corner of the icon, which stands in the middle or, with names beside it, at the left
        className={cn(
          'absolute top-1 left-1/2 min-w-5 rounded-full bg-danger px-1 text-center text-xs leading-5 font-bold text-background xl:group-data-labels/menu:left-6',
          className,
        )}
      >
        {n > 99 ? '99+' : n}
      </span>
      <span className="sr-only">{label}</span>
    </>
  );
}
