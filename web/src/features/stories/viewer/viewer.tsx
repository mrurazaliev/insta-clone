'use client';

import { ChevronLeft, ChevronRight, Pause, Play, Send, Volume2, VolumeX, X } from 'lucide-react';
import { Dialog as Primitive } from 'radix-ui';
import { useCallback, useEffect, useEffectEvent, useImperativeHandle, useMemo, useReducer, useRef, useState } from 'react';
import { errorData } from '@/shared/api/api-error';
import { OfflineBanner } from '@/shared/layout/offline-banner';
import { useBetweenFeatures } from '@/shared/lib/between-features';
import { useLocale, useT } from '@/shared/lib/i18n/use-t';
import { timeAgo } from '@/shared/lib/time-ago';
import { cn } from '@/shared/lib/utils';
import { useAppDispatch, useAppSelector } from '@/shared/store/hooks';
import { Avatar } from '@/shared/ui/avatar';
import { Button, buttonVariants } from '@/shared/ui/button';
import { LoadState } from '@/shared/ui/load-state';
import { Message } from '@/shared/ui/message';
import { useReturnFocus } from '@/shared/ui/use-return-focus';
import { authorsIn, hideAuthors, hideOwnRing, useGetStoriesQuery, useGetStoryOfMessageQuery, useGetTrayInfiniteQuery, type Links, type Story } from '../api';
import { StoryFrame } from '../story-frame';
import { Bars } from './bars';
import { Comments } from './comments';
import { LikeButton, useLikes } from './like-button';
import { Panel, type PanelHandle } from './panel';
import { StoryMedia, type Ready } from './story-media';
import { StoryOptions } from './story-options';
import { useTabHidden } from './use-progress';
import { useRecordViews } from './use-record-views';
import { useMuted } from './use-sound';
import { nextAuthor, reduceViewer, startViewing, stepOf, watchedAuthors } from './viewer-state';
import { ViewersList } from './viewers-list';

type Direction = 'next' | 'previous';

// White on a shade that is dark enough for a white photo. Presses beside its buttons reach the frame under it.
const overFrame = 'pointer-events-none absolute inset-x-0 z-10 from-black/70 via-black/60 via-45% to-transparent px-1 text-white scheme-dark';

type Counts = Pick<Partial<Story>, 'views' | 'comments'>;

type Props = {
  ref: React.Ref<PanelHandle>;
  author: string;
  // the next authors of the row follow this one
  fromRow?: boolean;
  // only the Story of this message is shown, however often it was watched
  message?: string;
  // it was opened by a link: there is no page behind it to go back to
  isPage?: boolean;
  onClose: () => void;
  // closes it and opens this page
  onVisit: (href: string) => void;
};

export function Viewer({ ref, author, fromRow = false, message, isPage = false, onClose, onVisit }: Props) {
  const t = useT();
  const focus = useReturnFocus();
  const { state, step, dispatch, request } = useViewing(author, fromRow, message);
  const { StoryMessageForm } = useBetweenFeatures();
  const [held, setHeld] = useState(false);
  const [paused, setPaused] = useState(false);
  // the Story whose file has loaded and is on the screen
  const [ready, setReady] = useState<Ready>();
  const [muted, toggleMuted] = useMuted();
  const tabHidden = useTabHidden();
  // opened by a link, it can be ready before the splash has gone
  const isCovered = useAppSelector(({ server }) => !server.opened);
  const { likeOf, toggleLike } = useLikes();
  const [opened, setOpened] = useState<{ panel: 'viewers' | 'comments' | 'message'; id: string }>();
  const openPanel = useRef<PanelHandle>(null);
  // the menu «…» or its question is open
  const [busy, setBusy] = useState(false);
  // by Story, when they are newer than those it came with
  const [counts, setCounts] = useState<Record<string, Counts>>({});

  const { items, open, turn, asked } = state;
  const item = step.kind === 'story' ? step.item : undefined;
  const story = item && { ...item.story, ...counts[item.story.id] };
  const ofAuthor = items.filter((other) => other.author === item?.author);
  // a panel goes together with its Story, when that one is not there any more
  const panel = opened && opened.id === story?.id ? opened.panel : undefined;
  const closePanel = () => setOpened(undefined);
  // the reasons to stand still (plan 010, D7)
  const isLoaded = item !== undefined && item.story.id === ready?.id;
  const isShown = isLoaded && !tabHidden && !isCovered;
  const running = isShown && !held && !paused && !panel && !busy;

  const isOver = step.kind === 'end';
  const close = useEffectEvent(onClose);
  useEffect(() => {
    if (isOver) close();
  }, [isOver]);

  const recordView = useRecordViews();
  const onShown = useEffectEvent(() => {
    if (!item || item.seen) return;
    dispatch({ type: 'shown', id: item.story.id });
    if (!item.own) void recordView(item.story.id);
  });
  const video = isLoaded ? ready.video : undefined;
  useEffect(() => {
    if (!isShown) return;
    if (!video) return onShown();
    // of a video only the size has come yet: it is seen when it really plays (010-AC60)
    const onPlaying = () => onShown();
    video.addEventListener('playing', onPlaying);
    return () => video.removeEventListener('playing', onPlaying);
  }, [isShown, item?.story.id, video]);

  const go = (direction: Direction) => {
    setHeld(false);
    dispatch({ type: direction });
  };
  const onRefused = useCallback(() => setPaused(true), []);
  const onLinks = useCallback((id: string, links: Links) => dispatch({ type: 'links', id, links }), [dispatch]);
  const onGone = useCallback((id: string) => dispatch({ type: 'gone', id }), [dispatch]);

  const setCount = (id: string, count: Counts) => setCounts((all) => ({ ...all, [id]: { ...all[id], ...count } }));

  const change = useAppDispatch();
  const content = useRef<HTMLDivElement>(null);
  const onDeleted = (id: string) => {
    // a chat shows one Story, the author may have others
    if (!message && !items.some(({ own, story }) => own && story.id !== id)) change(hideOwnRing());
    // «Back» may have closed the viewer meanwhile
    if (!content.current) return;
    if (items[open + 1]?.own) dispatch({ type: 'deleted', id });
    else onClose();
  };

  // «Back» and Escape close what stands on top: first the panel, then the viewer
  const tryClose = () => {
    if (!panel) return true;
    if (openPanel.current?.tryClose() ?? true) closePanel();
    return false;
  };
  useImperativeHandle(ref, () => ({ tryClose }));

  const onKeyDown = (event: React.KeyboardEvent) => {
    // React also tells about the keys of the menu and the question, which are drawn elsewhere
    if (!event.currentTarget.contains(event.target as Node)) return;
    if (event.key === 'ArrowLeft') go('previous');
    else if (event.key === 'ArrowRight') go('next');
    else return;
    event.preventDefault();
  };

  return (
    // in its first moments an open panel does not catch Escape yet, so the viewer asks what stands on top
    <Primitive.Root open onOpenChange={(isOpen) => !isOpen && tryClose() && onClose()}>
      <Primitive.Portal>
        <Primitive.Overlay className="fixed inset-0 z-40 bg-background" />
        <Primitive.Content
          aria-describedby={undefined}
          {...focus}
          ref={content}
          onKeyDown={onKeyDown}
          // not higher: the shade of a panel lies on it
          className="fixed inset-0 z-40 flex justify-center bg-background text-foreground outline-none"
        >
          <Primitive.Title className="sr-only">{t('tray.author', { username: item?.author ?? asked })}</Primitive.Title>
          {/* As high as the screen. What the frame, always 9:16, leaves free has the colour of the Story. */}
          <div
            style={{ backgroundColor: item?.story.color }}
            className="relative flex h-dvh w-full items-center justify-center md:w-[min(calc(100vw-8rem),calc(100dvh*9/16))]"
          >
            <header className={cn(overFrame, 'top-0 bg-linear-to-b pt-2 pb-16')}>
              {item && (
                <Bars
                  total={ofAuthor.length}
                  open={ofAuthor.indexOf(item)}
                  turn={`${item.story.id}-${turn}`}
                  running={running}
                  kind={item.story.kind}
                  video={video}
                  onRefused={onRefused}
                  onEnd={() => go('next')}
                />
              )}
              {/* the cross of a phone stands at the end of this row */}
              <div className="flex h-14 items-center gap-2 pr-10 pl-2 text-sm md:pr-0">
                {item && (
                  <>
                    <Avatar username={item.author} link={item.authorAvatar} letter className="size-8 font-semibold" />
                    <span className="truncate font-semibold">{item.author}</span>
                    <StoryTime key={item.story.id} createdAt={item.story.createdAt} />
                  </>
                )}
                <div className="pointer-events-auto ml-auto flex shrink-0">
                  {item?.story.kind === 'video' && (
                    <IconButton label={t(muted ? 'story.unmute' : 'story.mute')} onClick={toggleMuted}>
                      {muted ? <VolumeX aria-hidden className="size-5" /> : <Volume2 aria-hidden className="size-5" />}
                    </IconButton>
                  )}
                  {items.length > 0 && (
                    <IconButton label={t(paused ? 'story.play' : 'story.pause')} onClick={() => setPaused(!paused)}>
                      {paused ? <Play aria-hidden className="size-5" /> : <Pause aria-hidden className="size-5" />}
                    </IconButton>
                  )}
                  {item?.own && <StoryOptions key={item.story.id} id={item.story.id} onBusy={setBusy} onDeleted={onDeleted} />}
                </div>
              </div>
            </header>
            <IconButton
              label={t('action.close')}
              onClick={onClose}
              className="absolute top-4.5 right-1 z-10 max-md:scheme-dark max-md:text-white md:fixed md:right-4"
            >
              <X aria-hidden className="size-5" />
            </IconButton>

            {item ? (
              <>
                <StoryFrame color={item.story.color} className="w-[min(100%,calc(100dvh*9/16))] text-foreground scheme-dark">
                  {/* the next one of the same author loads behind the open one (010-AC62) */}
                  {items.slice(open, open + 2).map((near) => (
                    <StoryMedia
                      key={near.story.id}
                      item={near}
                      message={message}
                      open={near === item}
                      onLinks={onLinks}
                      onGone={onGone}
                      onReady={setReady}
                      onVisit={onVisit}
                    />
                  ))}
                </StoryFrame>
                <PressArea onHold={setHeld} onPress={go} />
              </>
            ) : (
              <div className="flex size-full items-center justify-center bg-background text-foreground scheme-dark">
                {step.kind === 'unavailable' ? (
                  <Message text={t('story.unavailable')}>
                    {isPage && <Button onClick={onClose}>{t('action.home')}</Button>}
                  </Message>
                ) : (
                  <LoadState request={request}>{() => null}</LoadState>
                )}
              </div>
            )}
            {items.length > 0 && (
              <>
                <SideButton label={t('story.previous')} onClick={() => go('previous')} className="left-2 md:-left-12">
                  <ChevronLeft aria-hidden className="size-5" />
                </SideButton>
                <SideButton label={t('story.next')} onClick={() => go('next')} className="right-2 md:-right-12">
                  <ChevronRight aria-hidden className="size-5" />
                </SideButton>
              </>
            )}

            {story && (
              <footer className={cn(overFrame, 'bottom-0 bg-linear-to-t pt-16')}>
                <div className="relative flex h-16 items-center px-1 [&_button]:pointer-events-auto">
                  {item.own && (
                    <Button variant="ghost" onClick={() => setOpened({ panel: 'viewers', id: story.id })}>
                      {t('story.seen', { n: story.views ?? 0 })}
                    </Button>
                  )}
                  <Button variant="ghost" onClick={() => setOpened({ panel: 'comments', id: story.id })}>
                    {t('comment.count', { n: story.comments })}
                  </Button>
                  {!item.own && (
                    <>
                      <LikeButton {...likeOf(story)} onToggle={() => toggleLike(story)} />
                      <IconButton label={t('chat.toAuthor')} onClick={() => setOpened({ panel: 'message', id: story.id })}>
                        <Send aria-hidden className="size-5" />
                      </IconButton>
                    </>
                  )}
                </div>
              </footer>
            )}
          </div>
          {/* the one of the page is behind the viewer */}
          <OfflineBanner />
        </Primitive.Content>
      </Primitive.Portal>
      {/* beside the viewer and not in it, so that its arrow keys do not turn over */}
      {story && panel === 'viewers' && (
        <ViewersList story={story} onCount={(views) => setCount(story.id, { views })} onClose={closePanel} />
      )}
      {story && panel === 'comments' && (
        <Comments
          ref={openPanel}
          story={story}
          onCount={(comments) => setCount(story.id, { comments })}
          onClose={closePanel}
        />
      )}
      {story && panel === 'message' && (
        <Panel title={t('chat.toAuthor')} onClose={tryClose}>
          <StoryMessageForm ref={openPanel} author={item.author} storyId={story.id} onClose={closePanel} />
        </Panel>
      )}
    </Primitive.Root>
  );
}

function useViewing(author: string, fromRow: boolean, message?: string) {
  const [state, dispatch] = useReducer(reduceViewer, author, startViewing);
  const { asked, answered } = state;

  // The row loses watched authors when the viewer closes, in whatever way (010-AC3).
  const change = useAppDispatch();
  const latest = useRef(state);
  useEffect(() => {
    latest.current = state;
  });
  useEffect(
    () => () => {
      // the author of the one Story of a message may have others to watch
      if (!message) change(hideAuthors(watchedAuthors(latest.current)));
    },
    [change, message],
  );

  // the row is read as it is: asked for again, it would change under the hand
  const tray = useGetTrayInfiniteQuery(undefined, { skip: !fromRow, refetchOnMountOrArgChange: false, refetchOnReconnect: false });
  const { data, hasNextPage, isFetching, isError, fetchNextPage } = tray;
  const row = useMemo(() => ({ authors: authorsIn(data?.pages ?? []).map(({ username }) => username), more: hasNextPage }), [data, hasNextPage]);
  const wantsMore = hasNextPage && !nextAuthor(row, asked) && !isFetching && !isError;
  useEffect(() => {
    if (wantsMore) void fetchNextPage();
  }, [wantsMore, fetchNextPage]);

  const ofAuthor = useGetStoriesQuery(asked, { skip: answered || !!message });
  const ofMessage = useGetStoryOfMessageQuery(message ?? '', { skip: answered || !message });
  const stories = message ? ofMessage : ofAuthor;
  const came = stories.currentData;
  if (!answered && came) dispatch({ type: 'came', ...came });
  // nobody has this name, or there is nothing to show: the server does not say which (010-AC58)
  else if (!answered && errorData(stories.error).code === 'not_found') dispatch({ type: 'came', author: asked, own: false, stories: [] });

  const step = stepOf(state, row);
  if (step.kind === 'ask') dispatch({ type: 'ask', author: step.author });

  const request = step.kind === 'row' ? { ...tray, data: undefined, refetch: fetchNextPage } : stories;
  return { state, step, dispatch, request };
}

function StoryTime({ createdAt }: { createdAt: string }) {
  const [locale] = useLocale();
  // a Story is on the screen for seconds
  const [now] = useState(() => new Date());
  const date = new Date(createdAt);

  return (
    <time dateTime={createdAt} title={date.toLocaleString(locale)} className="shrink-0">
      {timeAgo(date, now, locale)}
    </time>
  );
}

// a longer press holds the Story and does not turn over
const shortPress = 300;

// The whole screen of a phone, the frame elsewhere: a press on its left part leads back, on its right part on.
function PressArea({ onHold, onPress }: { onHold: (held: boolean) => void; onPress: (direction: Direction) => void }) {
  const pressedAt = useRef(0);

  const onPointerUp = (event: React.PointerEvent) => {
    onHold(false);
    const { left, width } = event.currentTarget.getBoundingClientRect();
    if (event.timeStamp - pressedAt.current < shortPress) onPress(event.clientX < left + width / 2 ? 'previous' : 'next');
  };

  return (
    <div
      onPointerDown={(event) => {
        if (!event.isPrimary || event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        pressedAt.current = event.timeStamp;
        onHold(true);
      }}
      onPointerUp={onPointerUp}
      onPointerCancel={() => onHold(false)}
      // a long touch would open the menu of the browser
      onContextMenu={(event) => event.preventDefault()}
      className="absolute inset-0 touch-manipulation select-none"
    />
  );
}

type IconButtonProps = { label: string; onClick: () => void; children: React.ReactNode; className?: string };

const IconButton = ({ label, className, ...props }: IconButtonProps) => (
  <button type="button" aria-label={label} title={label} className={cn(buttonVariants({ variant: 'ghost', size: 'icon' }), className)} {...props} />
);

// over the frame on a phone, beside it where there is room
const SideButton = ({ className, ...props }: IconButtonProps) => (
  <IconButton className={cn('absolute top-1/2 z-10 -translate-y-1/2 rounded-full bg-black/60 text-white hover:bg-black/80', className)} {...props} />
);
