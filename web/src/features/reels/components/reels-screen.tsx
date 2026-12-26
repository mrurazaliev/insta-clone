'use client';

import { ChevronDown, ChevronUp } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import type { Post } from '@/features/posts/api';
import { PostCaption } from '@/features/posts/components/post-caption';
import { PostOptions } from '@/features/posts/components/post-options';
import { Comments } from '@/features/reactions/components/comments';
import { PostActions } from '@/features/reactions/components/post-actions';
import { useT } from '@/shared/lib/i18n/use-t';
import { useBackGuard } from '@/shared/lib/use-back-guard';
import { useWaking } from '@/shared/lib/use-waking';
import { Avatar } from '@/shared/ui/avatar';
import { buttonVariants } from '@/shared/ui/button';
import { Dialog } from '@/shared/ui/dialog';
import { LoadError } from '@/shared/ui/load-error';
import { LoadState } from '@/shared/ui/load-state';
import { Message } from '@/shared/ui/message';
import { Spinner } from '@/shared/ui/spinner';
import { WakingMessage } from '@/shared/ui/waking-message';
import { useGetReelsInfiniteQuery } from '../api';
import { CreateReelButton } from '../create/create-reel';
import { ReelPlayer } from './reel-player';

// The section «Reels»: one video on the screen, from new to old.
export function ReelsScreen() {
  const t = useT();
  const request = useGetReelsInfiniteQuery();
  const { data, isError } = request;
  const posts = useMemo(() => data?.pages.flatMap((part) => part.posts) ?? [], [data]);

  // an error does not take away the Reels that are already shown
  return (
    <LoadState request={{ ...request, isError: isError && !data }}>
      {() =>
        // all shown Reels can be deleted while the next part is on its way
        posts.length === 0 && !request.hasNextPage ? (
          <Message text={t('empty.reels.text')}>
            <CreateReelButton />
            <Link href="/explore" className={buttonVariants({ variant: 'ghost' })}>
              {t('empty.reels.action')}
            </Link>
          </Message>
        ) : (
          <ReelList posts={posts} request={request} />
        )
      }
    </LoadState>
  );
}

type Request = ReturnType<typeof useGetReelsInfiniteQuery>;

function ReelList({ posts, request }: { posts: Post[]; request: Request }) {
  const t = useT();
  const { isError, isFetching, isFetchingNextPage, hasNextPage, fetchNextPage } = request;
  const list = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(0);
  // the Reel whose comments are open
  const [discussed, setDiscussed] = useState<Post>();
  const { enter, leave } = useBackGuard(() => {
    setDiscussed(undefined);
    return true;
  });

  // the next part on its way or its error takes the place of a Reel after the last one
  const hasEnd = isFetchingNextPage || (isError && !isFetching);
  const count = posts.length + (hasEnd ? 1 : 0);

  useEffect(() => {
    const places = [...list.current!.children];
    const observer = new IntersectionObserver(
      (entries) => {
        const seen = entries.find((entry) => entry.isIntersecting);
        if (seen) setOpen(places.indexOf(seen.target));
      },
      { root: list.current, threshold: 0.6 },
    );
    places.forEach((place) => observer.observe(place));
    return () => observer.disconnect();
  }, [posts, count]);

  const wantsMore = hasNextPage && open >= posts.length - 2 && !isFetching && !isError;
  useEffect(() => {
    if (wantsMore) void fetchNextPage();
  }, [wantsMore, fetchNextPage]);

  const go = (step: 1 | -1) => {
    const { clientHeight } = list.current!;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    list.current!.scrollTo({ top: (open + step) * clientHeight, behavior: calm ? 'instant' : 'smooth' });
  };

  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const isElsewhere = event.target instanceof Element && event.target.closest('input, textarea, [role=dialog], [role=alertdialog], [role=menu]');
    if (event.defaultPrevented || isElsewhere) return;
    event.preventDefault();
    go(event.key === 'ArrowDown' ? 1 : -1);
  });
  useEffect(() => {
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const arrow = buttonVariants({ variant: 'ghost', size: 'icon', className: 'rounded-full bg-black/60 text-white hover:bg-black/80' });

  return (
    // the bars of a phone take 7rem
    <div className="relative h-[calc(100dvh-7rem)] md:h-dvh">
      <div ref={list} className="h-full snap-y snap-mandatory [scrollbar-width:none] overflow-y-auto overscroll-contain">
        {posts.map((post, index) => (
          <Reel
            key={post.id}
            post={post}
            open={index === open}
            load={index === open || index === open + 1}
            onComments={() => {
              enter();
              setDiscussed(post);
            }}
          />
        ))}
        {hasEnd && <ListEnd request={request} />}
      </div>
      <CreateReelButton className="absolute top-3 left-3" />
      <div className="absolute top-1/2 right-3 flex -translate-y-1/2 flex-col gap-2">
        <button type="button" aria-label={t('reel.previous')} title={t('reel.previous')} disabled={open === 0} onClick={() => go(-1)} className={arrow}>
          <ChevronUp aria-hidden className="size-5" />
        </button>
        <button type="button" aria-label={t('reel.next')} title={t('reel.next')} disabled={open >= count - 1} onClick={() => go(1)} className={arrow}>
          <ChevronDown aria-hidden className="size-5" />
        </button>
      </div>
      {discussed && (
        <Dialog
          title={t('reel.by', { username: discussed.author })}
          onClose={() => {
            setDiscussed(undefined);
            void leave();
          }}
        >
          <div className="min-h-0 flex-1 overflow-y-auto">
            <Comments post={discussed} />
          </div>
        </Dialog>
      )}
    </div>
  );
}

// `snap-always`: a strong swipe does not fly over a Reel
const place = 'h-full snap-start snap-always';

function Reel({ post, open, load, onComments }: { post: Post; open: boolean; load: boolean; onComments: () => void }) {
  return (
    <article inert={!open} className={place}>
      <div className="relative mx-auto h-full max-w-[calc(100dvh*9/16)]">
        <ReelPlayer post={post} load={load} open={open} withSpace />
        {/* always light on dark, it lies on the video; a press between the words goes to the video */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-linear-to-t from-black/80 to-transparent pt-16 pb-2 text-foreground scheme-dark *:pointer-events-auto">
          <div className="flex items-center gap-1 pr-14 pl-3 text-sm">
            <Link href={`/${post.author}`} prefetch={false} className="flex min-w-0 items-center gap-2 rounded-sm font-semibold hover:underline">
              <Avatar username={post.author} link={post.authorAvatar} className="size-8" />
              <span className="truncate">{post.author}</span>
            </Link>
            {post.own && <PostOptions post={post} />}
          </div>
          {post.caption && (
            <div className="mt-2 max-h-[30dvh] overflow-y-auto px-3 text-sm">
              <PostCaption text={post.caption} folded />
            </div>
          )}
          <PostActions post={post} onComments={onComments} />
        </div>
      </div>
    </article>
  );
}

function ListEnd({ request }: { request: Request }) {
  const { error, isFetchingNextPage, isFetchNextPageError, fetchNextPage, refetch } = request;
  const waking = useWaking(isFetchingNextPage);

  return (
    <div className={`${place} flex items-center justify-center`}>
      {waking ? (
        <WakingMessage className="max-w-sm px-4" />
      ) : isFetchingNextPage ? (
        <Spinner />
      ) : (
        <LoadError error={error} onRetry={isFetchNextPageError ? fetchNextPage : refetch} />
      )}
    </div>
  );
}
