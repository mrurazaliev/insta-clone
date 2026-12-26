'use client';

import { Images } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { errorData } from '@/shared/api/api-error';
import { useChange } from '@/shared/api/use-change';
import { useT } from '@/shared/lib/i18n/use-t';
import { cn } from '@/shared/lib/utils';
import { useFurthestSeen } from '@/shared/lib/use-furthest-seen';
import { Button } from '@/shared/ui/button';
import { ChangeError } from '@/shared/ui/change-error';
import { Confirm } from '@/shared/ui/confirm';
import { Dialog } from '@/shared/ui/dialog';
import { LoadError } from '@/shared/ui/load-error';
import { LoadState } from '@/shared/ui/load-state';
import { Message } from '@/shared/ui/message';
import { Spinner } from '@/shared/ui/spinner';
import {
  useEraseArchivePostMutation,
  useEraseArchiveStoryMutation,
  useGetArchivePostQuery,
  useGetArchivePostsInfiniteQuery,
  useGetArchiveReelsInfiniteQuery,
  useGetArchiveStoriesInfiniteQuery,
  useGetArchiveStoryQuery,
  useRestoreArchivePostMutation,
  type ArchivePost,
  type ArchiveReel,
  type ArchiveStory,
} from '../api';

type Tab = 'stories' | 'posts' | 'reels';
type Opened = { tab: Tab; id: string };

export function ArchiveScreen() {
  const t = useT();
  const [tab, setTab] = useState<Tab>('stories');
  const [opened, setOpened] = useState<Opened>();

  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="px-4 py-4 text-xl font-semibold">{t('archive.title')}</h1>
      <div className="flex border-b">
        {(['stories', 'posts', 'reels'] as const).map((name) => (
          <button
            key={name}
            type="button"
            aria-current={tab === name ? 'page' : undefined}
            onClick={() => setTab(name)}
            className={cn(
              '-mb-px flex-1 border-b-2 border-transparent py-3 text-sm font-semibold text-muted-foreground hover:text-foreground',
              tab === name && 'border-foreground text-foreground',
            )}
          >
            {t(`archive.${name}`)}
          </button>
        ))}
      </div>
      {tab === 'stories' && <StoriesGrid onOpen={(id) => setOpened({ tab, id })} />}
      {tab === 'posts' && <PostsGrid onOpen={(id) => setOpened({ tab, id })} />}
      {tab === 'reels' && <ReelsGrid onOpen={(id) => setOpened({ tab, id })} />}
      {opened?.tab === 'stories' && <StoryView id={opened.id} onClose={() => setOpened(undefined)} />}
      {opened && opened.tab !== 'stories' && <PostView id={opened.id} kind={opened.tab} onClose={() => setOpened(undefined)} />}
    </div>
  );
}

function StoriesGrid({ onOpen }: { onOpen: (id: string) => void }) {
  const t = useT();
  const list = useGetArchiveStoriesInfiniteQuery();
  const stories = useMemo(() => list.data?.pages.flatMap((part) => part.stories) ?? [], [list.data]);
  return (
    <PictureGrid
      items={stories}
      list={list}
      picture={(story) => story.picture}
      onOpen={onOpen}
      label={(story) => t(story.kind === 'video' ? 'archive.video' : 'archive.photo')}
    />
  );
}

function PostsGrid({ onOpen }: { onOpen: (id: string) => void }) {
  const list = useGetArchivePostsInfiniteQuery();
  const posts = useMemo(() => list.data?.pages.flatMap((part) => part.posts) ?? [], [list.data]);
  return (
    <PictureGrid
      items={posts}
      list={list}
      picture={(post) => post.picture}
      onOpen={onOpen}
      extra={(post) => post.photos > 1 && <Images aria-hidden className="absolute top-2 right-2 size-5 text-white drop-shadow" />}
    />
  );
}

function ReelsGrid({ onOpen }: { onOpen: (id: string) => void }) {
  const list = useGetArchiveReelsInfiniteQuery();
  const reels = useMemo(() => list.data?.pages.flatMap((part) => part.reels) ?? [], [list.data]);
  return <PictureGrid items={reels} list={list} picture={(reel) => reel.picture} onOpen={onOpen} />;
}

type GridItem = ArchiveStory | ArchivePost | ArchiveReel;
type GridList = {
  data?: unknown;
  error?: unknown;
  isError: boolean;
  isFetching: boolean;
  isFetchingNextPage: boolean;
  isFetchNextPageError: boolean;
  hasNextPage: boolean;
  fetchNextPage: () => unknown;
  refetch: () => PromiseLike<unknown>;
};

function PictureGrid<T extends GridItem>({
  items,
  list,
  picture,
  onOpen,
  extra,
  label,
}: {
  items: T[];
  list: GridList;
  picture: (item: T) => string;
  onOpen: (id: string) => void;
  extra?: (item: T) => React.ReactNode;
  label?: (item: T) => string;
}) {
  const t = useT();
  const { data, error, isError, isFetching, isFetchingNextPage, isFetchNextPageError, hasNextPage, fetchNextPage, refetch } = list;
  const { list: grid, furthest } = useFurthestSeen<HTMLDivElement>(items);
  const wantsMore = hasNextPage && furthest >= items.length - 3 && !isFetching && !isError;
  useEffect(() => {
    if (wantsMore) void fetchNextPage();
  }, [wantsMore, fetchNextPage]);

  return (
    <LoadState request={{ data, error, isError: isError && !data, isFetching, refetch }}>
      {() =>
        items.length === 0 ? (
          <p className="px-4 py-16 text-center text-muted-foreground">{t('archive.empty')}</p>
        ) : (
          <>
            <div ref={grid} className="grid grid-cols-3 gap-1">
              {items.map((item) => (
                <ArchivePicture key={item.id} src={picture(item)} alt={label?.(item) ?? ''} onOpen={() => onOpen(item.id)} renew={refetch}>
                  {extra?.(item)}
                </ArchivePicture>
              ))}
            </div>
            {isFetchingNextPage && <Spinner className="mx-auto mt-13 mb-12" />}
            {isError && !isFetching && (
              <LoadError error={error} onRetry={isFetchNextPageError ? fetchNextPage : refetch} className="min-h-0 py-10" />
            )}
          </>
        )
      }
    </LoadState>
  );
}

function ArchivePicture({
  src,
  alt,
  onOpen,
  renew,
  children,
}: {
  src: string;
  alt: string;
  onOpen: () => void;
  renew: () => PromiseLike<unknown>;
  children?: React.ReactNode;
}) {
  const [link, setLink] = useState<'first' | 'renewing' | 'renewed'>('first');
  const renewLink = async () => {
    if (link !== 'first') return;
    setLink('renewing');
    await renew();
    setLink('renewed');
  };

  return (
    <button type="button" onClick={onOpen} className="relative block aspect-square overflow-hidden bg-muted">
      {link !== 'renewing' && (
        // eslint-disable-next-line @next/next/no-img-element -- a private link that changes: Next.js cannot prepare it
        <img src={src} alt={alt} loading="lazy" onError={() => void renewLink()} className="size-full object-cover" />
      )}
      {children}
    </button>
  );
}

function StoryView({ id, onClose }: { id: string; onClose: () => void }) {
  const t = useT();
  const request = useGetArchiveStoryQuery(id);
  const [erase] = useEraseArchiveStoryMutation();
  const { run, state } = useChange();
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<unknown>();

  if (errorData(request.error).code === 'not_found') {
    return (
      <Message text={t('story.unavailable')}>
        <Button onClick={onClose}>{t('action.close')}</Button>
      </Message>
    );
  }

  const eraseNow = async () => {
    setError(undefined);
    const result = await run(() => erase(id));
    if (!result) return;
    setError(result.error);
    if (!result.error) onClose();
  };

  return (
    <LoadState request={request}>
      {(story) => (
        <Dialog title={t('archive.story')} onClose={onClose}>
          <div className="flex min-h-0 flex-1 flex-col items-center overflow-y-auto p-4">
            <div className="relative aspect-9/16 w-full max-w-sm overflow-hidden" style={{ backgroundColor: story.color ?? '#000' }}>
              {story.kind === 'video' ? (
                <video src={story.links.file} poster={story.links.cover ?? undefined} controls className="size-full object-contain" />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element -- a private link that changes
                <img src={story.links.file} alt={t('archive.story')} className="size-full object-contain" />
              )}
            </div>
            <p className="mt-3 text-sm">{t('story.seen', { n: story.views })}</p>
            <div className="mt-3 flex gap-2">
              <Button onClick={() => setAsking(true)}>{t('archive.erase')}</Button>
            </div>
            {asking && (
              <Confirm
                question={t('archive.eraseQuestion')}
                action={t('archive.erase')}
                locked={state === 'sending'}
                waiting={state === 'waiting'}
                onConfirm={() => void eraseNow()}
                onCancel={() => setAsking(false)}
              >
                <ChangeError error={error} failed="archive.failed" gone="story.unavailable" />
              </Confirm>
            )}
          </div>
        </Dialog>
      )}
    </LoadState>
  );
}

function PostView({ id, kind, onClose }: { id: string; kind: 'posts' | 'reels'; onClose: () => void }) {
  const t = useT();
  const request = useGetArchivePostQuery({ id, kind });
  const [restore] = useRestoreArchivePostMutation();
  const [erase] = useEraseArchivePostMutation();
  const { run, state } = useChange();
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<unknown>();

  if (errorData(request.error).code === 'not_found') {
    return (
      <Message text={t('post.unavailable')}>
        <Button onClick={onClose}>{t('action.close')}</Button>
      </Message>
    );
  }

  const restoreNow = async () => {
    setError(undefined);
    const result = await run(() => restore({ id, kind }));
    if (!result) return;
    setError(result.error);
    if (!result.error) onClose();
  };

  const eraseNow = async () => {
    setError(undefined);
    const result = await run(() => erase({ id, kind }));
    if (!result) return;
    setError(result.error);
    if (!result.error) onClose();
  };

  return (
    <LoadState request={request}>
      {(post) => (
        <Dialog wide title={kind === 'reels' ? t('archive.reels') : t('archive.posts')} locked={state !== 'idle'} onClose={onClose}>
          <div className="mx-auto flex min-h-0 w-full max-w-lg flex-1 flex-col gap-3 overflow-y-auto p-4">
            {post.photos.map((photo, n) => (
              // eslint-disable-next-line @next/next/no-img-element -- a private link that changes
              <img key={photo} src={photo} alt={post.alts[n] || t('post.photo', { n: n + 1, total: post.photos.length, username: post.author })} className="w-full" />
            ))}
            {post.video && <video src={post.video.link} controls className="w-full" />}
            <ChangeError error={error} failed="archive.failed" gone="post.unavailable" />
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => void restoreNow()} disabled={state !== 'idle'}>
                {t('archive.restore')}
              </Button>
              <Button variant="ghost" onClick={() => setAsking(true)}>
                {t('archive.erase')}
              </Button>
            </div>
          </div>
          {asking && (
            <Confirm
              question={t('archive.eraseQuestion')}
              action={t('archive.erase')}
              locked={state === 'sending'}
              waiting={state === 'waiting'}
              onConfirm={() => void eraseNow()}
              onCancel={() => setAsking(false)}
            >
              <ChangeError error={error} failed="archive.failed" gone="post.unavailable" />
            </Confirm>
          )}
        </Dialog>
      )}
    </LoadState>
  );
}
