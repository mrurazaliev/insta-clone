import { cn } from '@/shared/lib/utils';

// A short text in the middle of the screen with, usually, one thing to do about it.
export function Message({ text, children, className }: { text: string; children?: React.ReactNode; className?: string }) {
  return (
    <div className={cn('mx-auto flex min-h-[60dvh] max-w-sm flex-col items-center justify-center gap-4 px-4 text-center', className)}>
      <p>{text}</p>
      {children}
    </div>
  );
}
