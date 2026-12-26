import { useEffect, useMemo } from 'react';
import { useGetPeopleInfiniteQuery } from '@/features/profile/api';
import { useGetAccountQuery } from '@/shared/api/account-api';
import type { Person } from '@/shared/api/search-api';
import { useFurthestSeen } from '@/shared/lib/use-furthest-seen';
import { useWaking } from '@/shared/lib/use-waking';
import { LoadError } from '@/shared/ui/load-error';
import { Spinner } from '@/shared/ui/spinner';
import { WakingMessage } from '@/shared/ui/waking-message';

// Whom the person follows, while nothing is typed; `children` draws one of them.
export function FollowedPeople({ children }: { children: (person: Person) => React.ReactNode }) {
  const me = useGetAccountQuery().data?.username;
  return me ? <Followed me={me}>{children}</Followed> : <Spinner className="mx-auto my-4" />;
}

function Followed({ me, children }: { me: string; children: (person: Person) => React.ReactNode }) {
  const { data, error, isError, isFetching, isFetchNextPageError, hasNextPage, fetchNextPage, refetch } = useGetPeopleInfiniteQuery({ username: me, side: 'following' });
  const people = useMemo(() => data?.pages.flatMap((part) => part.people) ?? [], [data]);
  const { list, furthest } = useFurthestSeen<HTMLUListElement>(people);
  const waking = useWaking(isFetching);

  const wantsMore = hasNextPage && furthest >= people.length - 3 && !isFetching && !isError;
  useEffect(() => {
    if (wantsMore) void fetchNextPage();
  }, [wantsMore, fetchNextPage]);

  return (
    <>
      <ul ref={list} className="flex flex-col p-0.5">
        {people.map((person) => (
          <li key={person.username}>{children(person)}</li>
        ))}
      </ul>
      {waking ? <WakingMessage className="py-4 text-sm" /> : isFetching && <Spinner className="mx-auto my-4" />}
      {isError && !isFetching && <LoadError error={error} onRetry={isFetchNextPageError ? fetchNextPage : refetch} className="min-h-0 py-4" />}
    </>
  );
}
