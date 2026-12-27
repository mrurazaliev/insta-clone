'use client';

import { Check } from 'lucide-react';
import { useEffect, useMemo } from 'react';
import { useFurthestSeen } from '@/shared/lib/use-furthest-seen';
import { useT } from '@/shared/lib/i18n/use-t';
import { useWaking } from '@/shared/lib/use-waking';
import { cn } from '@/shared/lib/utils';
import { Avatar } from '@/shared/ui/avatar';
import { LoadError } from '@/shared/ui/load-error';
import { LoadState } from '@/shared/ui/load-state';
import { Spinner } from '@/shared/ui/spinner';
import { WakingMessage } from '@/shared/ui/waking-message';
import { useGetChatsInfiniteQuery, type Peer } from '../api';

export const peopleGrid = 'grid grid-cols-4 gap-y-2';

// The people one has chats with, the latest first.
export function RecentPeople({ children }: { children: (person: Peer) => React.ReactNode }) {
  const t = useT();
  const list = useGetChatsInfiniteQuery('chats');
  const { data, error, isError, isFetching, isFetchingNextPage, isFetchNextPageError, hasNextPage, fetchNextPage } = list;
  // a chat can move up while the next part is on its way, and then it comes twice
  const people = useMemo(() => [...new Map(data?.pages.flatMap(({ chats }) => chats).map((chat) => [chat.username, chat])).values()], [data]);
  const { list: cells, furthest } = useFurthestSeen<HTMLUListElement>(people);
  const waking = useWaking(isFetchingNextPage);

  const wantsMore = hasNextPage && furthest >= people.length - 4 && !isFetching && !isError;
  useEffect(() => {
    if (wantsMore) void fetchNextPage();
  }, [wantsMore, fetchNextPage]);

  return (
    <LoadState request={{ ...list, isError: isError && !data }}>
      {() => (
        <>
          {people.length === 0 && <p className="py-4 text-center text-sm text-muted-foreground">{t('chat.noneYet')}</p>}
          <ul ref={cells} className={peopleGrid}>
            {people.map((person) => (
              <li key={person.username}>{children(person)}</li>
            ))}
          </ul>
          {waking && <WakingMessage className="py-4 text-sm" />}
          {isFetchingNextPage && !waking && <Spinner className="mx-auto my-4" />}
          {isFetchNextPageError && !isFetching && <LoadError error={error} onRetry={fetchNextPage} className="min-h-0 py-4" />}
        </>
      )}
    </LoadState>
  );
}

type Props = { person: Peer; isPicked: boolean; disabled: boolean; onToggle: () => void };

// One person of the grid: a click chooses, one more takes the choice back.
export function PersonCell({ person: { username, name, avatar }, isPicked, disabled, onToggle }: Props) {
  return (
    <button
      type="button"
      aria-pressed={isPicked}
      disabled={disabled}
      title={username}
      onClick={onToggle}
      className="flex w-full flex-col items-center gap-2 rounded-lg px-1 py-2 text-center text-sm outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:opacity-50"
    >
      <span className="relative">
        <Avatar username={username} link={avatar} className="size-16 md:size-18" />
        {isPicked && (
          <span className="absolute -right-0.5 -bottom-0.5 flex size-6 items-center justify-center rounded-full border-2 border-popover bg-primary text-primary-foreground">
            <Check aria-hidden className="size-3.5" />
          </span>
        )}
      </span>
      <span className={cn('line-clamp-2 max-w-full wrap-anywhere', isPicked && 'font-semibold')}>{name || username}</span>
    </button>
  );
}
