import { cn } from '@/shared/lib/utils';

type Props = { n: number; label: string; dot?: boolean; className?: string };

// The number at a section of the menu, or a `dot` in its place; screen readers hear `label`. Zero is not shown.
export function NavCount({ n, label, dot, className }: Props) {
  if (!n) return null;

  return (
    <>
      <span
        aria-hidden
        // over the corner of the icon, which stands in the middle below and at the left in the column
        data-dot={dot}
        className={cn(
          'absolute rounded-full bg-danger',
          dot ? 'top-2.5 left-1/2 ml-1.5 size-2 md:left-7 md:ml-0' : 'top-1 left-1/2 min-w-5 px-1 text-center text-xs leading-5 font-bold text-background md:left-6',
          className,
        )}
      >
        {!dot && (n > 99 ? '99+' : n)}
      </span>
      <span className="sr-only">{label}</span>
    </>
  );
}
