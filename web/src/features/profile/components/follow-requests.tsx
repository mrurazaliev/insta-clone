'use client';

import { useMemo, useRef } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { useWaking } from '@/shared/lib/use-waking';
import { Button } from '@/shared/ui/button';
import { ChangeError } from '@/shared/ui/change-error';
import { LoadState } from '@/shared/ui/load-state';
import { WakingMessage } from '@/shared/ui/waking-message';
import { useAnswerRequestMutation, useGetFollowRequestsInfiniteQuery } from '../api';
import { PeopleList } from './people-list';

// Those who wait for an answer to be allowed to follow me. `children`, the notifications, stand below (017).
export function FollowRequests({ children }: { children: React.ReactNode }) {
  const t = useT();
  const list = useGetFollowRequestsInfiniteQuery();
  const { data, isError } = list;
  const people = useMemo(() => data?.pages.flatMap((part) => part.people) ?? [], [data]);
  const heading = useRef<HTMLHeadingElement>(null);

  return (
    <LoadState request={{ ...list, isError: isError && !data }}>
      {({ pages }) => (
        <>
          {people.length > 0 && (
            <section className="mx-auto flex max-w-xl flex-col gap-4 px-4 py-6">
              <h2 ref={heading} tabIndex={-1} className="text-xl font-semibold outline-none">
                {t('requests.title')} <span className="text-muted-foreground">{pages[0]?.count}</span>
              </h2>
              <PeopleList request={list} people={people}>
                {({ username }) => <Answer username={username} onAnswered={() => heading.current?.focus()} />}
              </PeopleList>
            </section>
          )}
          {children}
        </>
      )}
    </LoadState>
  );
}

function Answer({ username, onAnswered }: { username: string; onAnswered: () => void }) {
  const t = useT();
  const [answer, { error, isLoading }] = useAnswerRequestMutation();
  const waking = useWaking(isLoading);

  const send = async (approve: boolean) => {
    const result = await answer({ username, approve });
    if (!result.error) onAnswered();
  };

  return (
    <div className="flex flex-col items-end gap-2 py-1">
      <div className="flex flex-wrap justify-end gap-2">
        <Button disabled={isLoading} aria-label={t('requests.approveOne', { name: username })} onClick={() => void send(true)}>
          {t('requests.approve')}
        </Button>
        <Button
          variant="ghost"
          className="bg-muted"
          disabled={isLoading}
          aria-label={t('requests.declineOne', { name: username })}
          onClick={() => void send(false)}
        >
          {t('requests.decline')}
        </Button>
      </div>
      {waking && <WakingMessage className="text-sm" />}
      <ChangeError error={error} failed="error.save" />
    </div>
  );
}
