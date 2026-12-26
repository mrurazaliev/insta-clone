import { useFollowMutation, useGetProfileQuery, type FollowState } from '@/features/profile/api';
import { FollowButton } from '@/features/profile/components/follow-button';
import { errorData } from '@/shared/api/api-error';
import { useT } from '@/shared/lib/i18n/use-t';
import { useWaking } from '@/shared/lib/use-waking';
import { Button } from '@/shared/ui/button';
import { WakingMessage } from '@/shared/ui/waking-message';

// Beside a new follower whom I do not follow. Once it was pressed, the button of the profile stands here.
export function FollowBack({ username, state }: { username: string; state: FollowState }) {
  const t = useT();
  const [follow, { data, error, isLoading, isSuccess }] = useFollowMutation();
  // from now on the state is that of the profile: the other button changes it there
  const profile = useGetProfileQuery(username, { skip: !isSuccess }).data;
  const { followed, requested, isPrivate } = profile ?? data ?? state;
  const waking = useWaking(isLoading);

  if (followed || requested) return isSuccess ? <FollowButton profile={{ username, followed, requested, isPrivate }} className="shrink-0" /> : null;

  return (
    <div className="flex flex-col items-end gap-1 text-right">
      <Button className="h-11 px-3 whitespace-nowrap md:h-9" disabled={isLoading} onClick={() => void follow({ username, follow: true })}>
        {t('notification.followBack')}
      </Button>
      {waking && <WakingMessage className="max-w-40 text-sm" />}
      {error && (
        <p role="alert" className="max-w-40 text-sm text-danger">
          {t(errorData(error).code === 'too_many_requests' ? 'error.tooManyRequests' : 'error.save')}
        </p>
      )}
    </div>
  );
}
