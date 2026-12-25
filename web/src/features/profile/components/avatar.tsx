import { UserRound } from 'lucide-react';
import { cn } from '@/shared/lib/utils';

// a placeholder until avatars can be uploaded
export function Avatar({ className }: { className?: string }) {
  return (
    <div className={cn('flex shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground', className)}>
      <UserRound aria-hidden className="size-1/2" />
    </div>
  );
}