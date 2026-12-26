import { cn } from '@/shared/lib/utils';

// Around the avatar of somebody whose Stories are worth opening.
export const Ring = ({ shown, children }: { shown: boolean; children: React.ReactNode }) => (
  <span className={cn('block shrink-0 rounded-full p-[3px]', shown && 'bg-linear-to-tr from-amber-500 via-pink-600 to-primary')}>{children}</span>
);
