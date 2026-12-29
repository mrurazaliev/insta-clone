'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { PostInStory, PostPlace } from '@/features/stories/post-in-story';
import { StoryFrame, StoryPicture } from '@/features/stories/story-frame';
import { Bars } from '@/features/stories/viewer/bars';
import { Comments } from '@/features/stories/viewer/comments';
import { ViewersList } from '@/features/stories/viewer/viewers-list';
import { errorData } from '@/shared/api/api-error';
import { useChange } from '@/shared/api/use-change';
import { useT } from '@/shared/lib/i18n/use-t';
import { Button, buttonVariants } from '@/shared/ui/button';
import { ChangeError } from '@/shared/ui/change-error';
import { Dialog } from '@/shared/ui/dialog';
import { LoadState } from '@/shared/ui/load-state';
import { Message } from '@/shared/ui/message';
import { cn } from '@/shared/lib/utils';
import { useGetHighlightStoryQuery, useRemoveHighlightStoryMutation, type HighlightStory } from '../api';

type Props = {
  id: string;
  stories: HighlightStory[];
  start: number;
  mine: boolean;
  author: string;
  onClose: () => void;
};

export function HighlightViewer({ id, stories, start, mine, author, onClose }: Props) {
  const t = useT();
  const [open, setOpen] = useState(start);
  const [panel, setPanel] = useState<'viewers' | 'comments'>();
  const video = useRef<HTMLVideoElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(0);
  const story = stories[open];
  const request = useGetHighlightStoryQuery({ id, storyId: story?.id ?? '' }, { skip: !story });
  const [remove] = useRemoveHighlightStoryMutation();
  const { run, state } = useChange();
  const [error, setError] = useState<unknown>();

  useEffect(() => {
    box.current?.focus();
  }, []);

  useEffect(() => {
    if (!story) onClose();
  }, [story, onClose]);

  if (!story) return null;

  const go = (step: number) => {
    const next = open + step;
    if (next < 0) return;
    if (next >= stories.length) return onClose();
    setReady(0);
    setOpen(next);
  };

  const takeOut = async () => {
    setError(undefined);
    const result = await run(() => remove({ id, storyId: story.id }));
    if (!result) return;
    setError(result.error);
    if (!result.error) onClose();
  };

  if (errorData(request.error).code === 'not_found') {
    return (
      <Message text={t('highlights.unavailable')}>
        <Button onClick={onClose}>{t('action.close')}</Button>
      </Message>
    );
  }

  return (
    <Dialog title={t('highlights.title')} locked={state !== 'idle'} onClose={onClose}>
      <div
        ref={box}
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.key === 'ArrowLeft') go(-1);
          else if (event.key === 'ArrowRight') go(1);
          else return;
          event.preventDefault();
        }}
        className="flex min-h-0 flex-1 flex-col items-center overflow-y-auto p-4 outline-none"
      >
        <LoadState request={request}>
          {({ links }) => (
            <>
              <div className="w-full max-w-sm">
                <Bars
                  total={stories.length}
                  open={open}
                  turn={`${story.id}-${ready}`}
                  running={!panel}
                  kind={story.kind}
                  video={video.current ?? undefined}
                  onEnd={() => go(1)}
                  onRefused={() => undefined}
                />
              </div>
              <StoryFrame color={story.color ?? '#000000'} className="mt-2 w-full max-w-sm">
                {'post' in links ? (
                  <PostPlace>
                    {links.post ? (
                      <PostInStory post={links.post} />
                    ) : (
                      <p className="rounded-lg bg-muted px-4 py-3 text-sm">{t('chat.postUnavailable')}</p>
                    )}
                  </PostPlace>
                ) : story.kind === 'video' ? (
                  <video
                    ref={video}
                    src={links.file}
                    poster={links.cover ?? undefined}
                    aria-label={t('story.video', { username: author })}
                    playsInline
                    autoPlay
                    onLoadedMetadata={() => setReady((n) => n + 1)}
                    className="absolute inset-0 size-full object-contain"
                  />
                ) : (
                  <StoryPicture src={links.file} alt={t('story.photo', { username: author })} />
                )}
              </StoryFrame>
              <div className="mt-3 flex flex-wrap items-center justify-center gap-2 [&_button]:h-11 md:[&_button]:h-9">
                <button type="button" aria-label={t('story.previous')} onClick={() => go(-1)} className={cn(buttonVariants({ variant: 'ghost', size: 'icon' }))}>
                  <ChevronLeft aria-hidden className="size-5" />
                </button>
                <button type="button" aria-label={t('story.next')} onClick={() => go(1)} className={cn(buttonVariants({ variant: 'ghost', size: 'icon' }))}>
                  <ChevronRight aria-hidden className="size-5" />
                </button>
                {mine && (
                  <Button variant="ghost" onClick={() => setPanel('viewers')}>
                    {t('story.seen', { n: story.views })}
                  </Button>
                )}
                <Button variant="ghost" onClick={() => setPanel('comments')}>
                  {t('comment.count', { n: story.comments })}
                </Button>
                {mine && (
                  <Button onClick={() => void takeOut()} disabled={state !== 'idle'}>
                    {t('highlights.remove')}
                  </Button>
                )}
              </div>
              <ChangeError error={error} failed="highlights.failed" gone="highlights.unavailable" />
            </>
          )}
        </LoadState>
      </div>
      {/* beside the Story and not in it, so that the arrow keys do not turn it over */}
      {panel === 'viewers' && <ViewersList story={story} onClose={() => setPanel(undefined)} />}
      {panel === 'comments' && <Comments story={story} readOnly onClose={() => setPanel(undefined)} />}
    </Dialog>
  );
}
