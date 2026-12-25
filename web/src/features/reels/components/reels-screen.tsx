'use client';

import { ChevronDown, ChevronUp, type LucideIcon } from 'lucide-react';
import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { Comments } from '@/features/reactions/components/comments';
import { useT } from '@/shared/lib/i18n/use-t';
import { useBackGuard } from '@/shared/lib/use-back-guard';
import { useWaking } from '@/shared/lib/use-waking';
import { Dialog } from '@/shared/ui/dialog';
import { LoadError } from '@/shared/ui/load-error';
import { LoadState } from '@/shared/ui/load-state';
import { Message } from '@/shared/ui/message';
import { Spinner } from '@/shared/ui/spinner';
import { WakingMessage } from '@/shared/ui/waking-message';
import { useGetReelsInfiniteQuery } from '../api';
import { CreateReelButton } from '../create/create-reel';
import { isForPage } from './keys';
import { ReelItem } from './reel-item';

// The section «Reels»: one on the screen, the others above and below it, from new to old.
export function ReelsScreen() {
  const t = useT();
  const reels = useGetReelsInfiniteQuery();
  const { data, isError, isFetching, hasNextPage, fetchNextPage } = reels;
  const posts = useMemo(() => data?.pages.flatMap((part) => part.posts) ?? [], [data]);
  const list = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState(0);
  // the Reel whose comments are open
  const [commentsOf, setCommentsOf] = useState<string>();
  const discussed = posts.find((post) => post.id === commentsOf);
  const { enter, leave } = useBackGuard(() => {
    setCommentsOf(undefined);
    return true;
  });

  // the next part comes at the last but one
  const wantsMore = hasNextPage && current >= posts.length - 2 && !isFetching && !isError;
  useEffect(() => {
    if (wantsMore) void fetchNextPage();
  }, [wantsMore, fetchNextPage]);

  useEffect(() => {
    const items = [...(list.current?.children ?? [])];
    const observer = new IntersectionObserver(
      (entries) => {
        const shown = entries.find((entry) => entry.isIntersecting);
        if (shown) setCurrent(items.indexOf(shown.target));
      },
      { root: list.current, threshold: 0.6 },
    );
    items.forEach((item) => observer.observe(item));
    return () => observer.disconnect();
    // the place under the last Reel comes and goes with these
  }, [posts, isFetching, isError]);

  const go = (step: 1 | -1) => {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    list.current?.children[current + step]?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'nearest' });
  };

  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    const step = ({ ArrowDown: 1, ArrowUp: -1 } as const)[event.key];
    if (!step || !list.current || !isForPage(event)) return;
    event.preventDefault();
    go(step);
  });
  useEffect(() => {
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  const openComments = (id: string) => {
    enter();
    setCommentsOf(id);
  };
  const closeComments = () => {
    setCommentsOf(undefined);
    void leave();
  };

  const hasEnd = reels.isFetchingNextPage || (isError && !isFetching);

  return (
    <LoadState request={{ ...reels, isError: isError && !data }}>
      {() =>
        posts.length === 0 && !hasNextPage ? (
          <Message text={t('empty.reels.text')}>
            <CreateReelButton />
          </Message>
        ) : (
          <div className="relative">
            {/* the bars above and below take 7rem of a phone (app-shell.tsx) */}
            <div
              ref={list}
              tabIndex={-1}
              className="h-[calc(100dvh-7rem)] snap-y snap-mandatory overflow-y-auto overscroll-contain outline-none [scrollbar-width:none] md:h-dvh"
            >
              {posts.map((post, index) => (
                <ReelItem
                  key={post.id}
                  post={post}
                  load={index === current || index === current + 1 ? 'video' : index < current ? 'cover' : 'nothing'}
                  onScreen={index === current}
                  onComments={() => openComments(post.id)}
                />
              ))}
              {hasEnd && (
                <div className="flex h-full snap-start snap-always items-center justify-center">
                  <ListEnd reels={reels} />
                </div>
              )}
            </div>
            <div className="absolute top-1/2 right-3 z-3 flex -translate-y-1/2 flex-col gap-2">
              <Arrow label={t('reel.previous')} icon={ChevronUp} disabled={current === 0} onClick={() => go(-1)} />
              <Arrow label={t('reel.next')} icon={ChevronDown} disabled={current >= posts.length - (hasEnd ? 0 : 1)} onClick={() => go(1)} />
            </div>
            <CreateReelButton className="absolute top-3 right-3 z-3" />
            {discussed && (
              <Dialog title={t('reel.comments')} onClose={closeComments}>
                <div className="min-h-0 flex-1 overflow-y-auto">
                  <Comments post={discussed} />
                </div>
              </Dialog>
            )}
          </div>
        )
      }
    </LoadState>
  );
}

type ArrowProps = { label: string; icon: LucideIcon; disabled: boolean; onClick: () => void };

function Arrow({ label, icon: Icon, disabled, onClick }: ArrowProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="flex size-10 items-center justify-center rounded-full bg-black/60 text-white outline-none hover:bg-black/80 focus-visible:ring-2 focus-visible:ring-ring disabled:invisible"
    >
      <Icon aria-hidden className="size-6" />
    </button>
  );
}

// What stands under the last Reel: the next part on its way or its error.
function ListEnd({ reels }: { reels: ReturnType<typeof useGetReelsInfiniteQuery> }) {
  const { error, isFetchingNextPage, isFetchNextPageError, fetchNextPage, refetch } = reels;
  const waking = useWaking(isFetchingNextPage);

  if (waking) return <WakingMessage className="px-4" />;
  if (isFetchingNextPage) return <Spinner />;
  return <LoadError error={error} onRetry={isFetchNextPageError ? fetchNextPage : refetch} className="min-h-0" />;
}
