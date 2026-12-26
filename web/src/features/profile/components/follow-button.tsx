'use client';

import { errorData } from '@/shared/api/api-error';
import { useT } from '@/shared/lib/i18n/use-t';
import { useWaking } from '@/shared/lib/use-waking';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import { WakingMessage } from '@/shared/ui/waking-message';
import { useFollowMutation, type Profile } from '../api';

// `describedBy` is the id of the name, for a list with many of these buttons.
type Props = { profile: Pick<Profile, 'username' | 'followed'>; describedBy?: string; className?: string };

export function FollowButton({ profile: { username, followed }, describedBy, className }: Props) {
  const t = useT();
  const [follow, { error, isLoading }] = useFollowMutation();
  const waking = useWaking(isLoading);

  return (
    <div className={cn('flex flex-col items-start gap-2', className)}>
      <Button
        variant={followed ? 'ghost' : 'default'}
        className={followed ? 'bg-muted' : undefined}
        disabled={isLoading}
        aria-describedby={describedBy}
        onClick={() => void follow({ username, follow: !followed })}
      >
        {t(followed ? 'profile.unfollow' : 'profile.follow')}
      </Button>
      {waking && <WakingMessage className="text-sm" />}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {t(errorData(error).code === 'too_many_requests' ? 'error.tooManyRequests' : 'error.save')}
        </p>
      )}
    </div>
  );
}