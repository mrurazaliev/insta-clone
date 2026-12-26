'use client';

import { useState } from 'react';
import { errorData } from '@/shared/api/api-error';
import { useT } from '@/shared/lib/i18n/use-t';
import { useWaking } from '@/shared/lib/use-waking';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import { Confirm } from '@/shared/ui/confirm';
import { WakingMessage } from '@/shared/ui/waking-message';
import { useFollowMutation, type FollowState, type Profile } from '../api';

// `describedBy` is the id of the name, for a list with many of these buttons.
type Props = { profile: Pick<Profile, 'username'> & FollowState; describedBy?: string; className?: string };

export function FollowButton({ profile: { username, followed, requested, isPrivate }, describedBy, className }: Props) {
  const t = useT();
  const [follow, { error, isLoading }] = useFollowMutation();
  const waking = useWaking(isLoading);
  const [asking, setAsking] = useState(false);
  const isOn = followed || requested;

  const change = () => {
    setAsking(false);
    void follow({ username, follow: !isOn });
  };

  return (
    <div className={cn('flex flex-col items-start gap-2', className)}>
      <Button
        variant={isOn ? 'ghost' : 'default'}
        className={isOn ? 'bg-muted' : undefined}
        disabled={isLoading}
        aria-describedby={describedBy}
        // coming back to a private account needs its approval, so leaving it is asked about
        onClick={() => (followed && isPrivate ? setAsking(true) : change())}
      >
        {t(followed ? 'profile.unfollow' : requested ? 'profile.requested' : 'profile.follow')}
      </Button>
      {waking && <WakingMessage className="text-sm" />}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {t(errorData(error).code === 'too_many_requests' ? 'error.tooManyRequests' : 'error.save')}
        </p>
      )}
      {asking && (
        <Confirm
          question={t('profile.unfollowQuestion', { name: username })}
          action={t('profile.unfollow')}
          onConfirm={change}
          onCancel={() => setAsking(false)}
        />
      )}
    </div>
  );
}
