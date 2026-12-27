'use client';

import { Check } from 'lucide-react';
import { useEffect, useMemo } from 'react';
import { useGetArchiveStoriesInfiniteQuery } from '@/features/archive/api';
import { useGetStoriesQuery } from '@/features/stories/api';
import { useGetAccountQuery } from '@/shared/api/account-api';
import { useT } from '@/shared/lib/i18n/use-t';
import { cn } from '@/shared/lib/utils';
import { Spinner } from '@/shared/ui/spinner';

export type PickStory = { id: string; picture: string | null };

export function usePickStories(taken: string[] = []) {
  const username = useGetAccountQuery().data?.username ?? '';
  const active = useGetStoriesQuery(username, { skip: !username });
  const archived = useGetArchiveStoriesInfiniteQuery();
  const { hasNextPage, isFetching, isError, fetchNextPage } = archived;

  useEffect(() => {
    if (hasNextPage && !isFetching && !isError) void fetchNextPage();
  }, [hasNextPage, isFetching, isError, fetchNextPage]);

  const stories = useMemo(() => {
    const live = active.data?.stories.map(({ id, picture }) => ({ id, picture })) ?? [];
    const old = archived.data?.pages.flatMap((part) => part.stories.map(({ id, picture }) => ({ id, picture }))) ?? [];
    const seen = new Set(live.map(({ id }) => id));
    return [...live, ...old.filter(({ id }) => !seen.has(id))].filter(({ id }) => !taken.includes(id));
  }, [active.data, archived.data, taken]);

  return { stories, loading: (!active.data && !active.isError) || (!archived.data && !archived.isError) || Boolean(hasNextPage) };
}

export function StoryPick({
  stories,
  picked,
  multiple,
  onToggle,
}: {
  stories: PickStory[];
  picked: string[];
  multiple: boolean;
  onToggle: (id: string) => void;
}) {
  const t = useT();

  return (
    <fieldset>
      <legend className="mb-2 text-sm text-muted-foreground">{t('highlights.pick')}</legend>
      <ul className="grid max-h-72 grid-cols-3 gap-1 overflow-y-auto">
        {stories.map((story, index) => {
          const on = picked.includes(story.id);
          return (
            <li key={story.id}>
              <label className={cn('relative block aspect-9/16 cursor-pointer overflow-hidden bg-muted', on && 'ring-2 ring-foreground')}>
                <input
                  type={multiple ? 'checkbox' : 'radio'}
                  name={multiple ? undefined : 'story'}
                  checked={on}
                  onChange={() => onToggle(story.id)}
                  aria-label={t('highlights.story', { n: index + 1 })}
                  className="sr-only"
                />
                {story.picture && (
                  // eslint-disable-next-line @next/next/no-img-element -- a private link that changes
                  <img src={story.picture} alt="" className="size-full object-cover" />
                )}
                {on && (
                  <span className="absolute top-1 right-1 flex size-5 items-center justify-center rounded-full bg-foreground text-background">
                    <Check aria-hidden className="size-3" />
                  </span>
                )}
              </label>
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}

export function PickWait({ loading }: { loading: boolean }) {
  return loading ? <Spinner className="mx-auto" /> : null;
}
