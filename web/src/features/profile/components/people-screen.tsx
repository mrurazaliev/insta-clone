'use client';

import Link from 'next/link';
import { useMemo, useRef } from 'react';
import { errorData } from '@/shared/api/api-error';
import { useT } from '@/shared/lib/i18n/use-t';
import { EmptyState } from '@/shared/ui/empty-state';
import { LoadState } from '@/shared/ui/load-state';
import { useGetPeopleInfiniteQuery, useGetProfileQuery, type Side } from '../api';
import { PeopleList } from './people-list';
import { RemoveFollower } from './remove-follower';

// The followers of a person, or those the person follows.
export function PeopleScreen({ username, side }: { username: string; side: Side }) {
  const t = useT();
  const list = useGetPeopleInfiniteQuery({ username, side });
  const { data, error, isError, isFetching } = list;
  const { data: me } = useGetProfileQuery(undefined);
  const people = useMemo(() => data?.pages.flatMap((part) => part.people) ?? [], [data]);
  const heading = useRef<HTMLHeadingElement>(null);

  if (!data && !isFetching) {
    const { code } = errorData(error);
    if (code === 'not_found') return <EmptyState text={t('error.notFound')} action={t('action.home')} href="/" />;
    if (code === 'forbidden') return <EmptyState text={t('profile.private')} action={t('action.home')} href="/" />;
  }

  const isMine = side === 'followers' && me?.username === username;

  // an error does not take away the people that are already shown
  return (
    <LoadState request={{ ...list, isError: isError && !data }}>
      {() => (
        <div className="mx-auto flex max-w-md flex-col gap-4 px-4 py-6">
          <div>
            <Link href={`/${username}`} className="text-sm break-words text-muted-foreground hover:underline">
              {username}
            </Link>
            <h1 ref={heading} tabIndex={-1} className="text-xl font-semibold outline-none">
              {t(`profile.${side}`)}
            </h1>
          </div>
          {people.length === 0 && (
            <p className="py-16 text-center text-muted-foreground">
              {t(side === 'followers' ? 'profile.noFollowers' : 'profile.noFollowing')}
            </p>
          )}
          <PeopleList request={list} people={people}>
            {isMine ? (person) => <RemoveFollower owner={username} username={person.username} onRemoved={() => heading.current?.focus()} /> : undefined}
          </PeopleList>
        </div>
      )}
    </LoadState>
  );
}
