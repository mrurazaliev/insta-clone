'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { errorData } from '@/shared/api/api-error';
import { useT } from '@/shared/lib/i18n/use-t';
import { useWaking } from '@/shared/lib/use-waking';
import { useAppDispatch } from '@/shared/store/hooks';
import { Button } from '@/shared/ui/button';
import { Spinner } from '@/shared/ui/spinner';
import { WakingMessage } from '@/shared/ui/waking-message';
import { storiesApi, type Links } from '../api';
import { PostInStory, PostPlace } from '../post-in-story';
import { nameTag, Sticker, StickerLayer, StoryPicture } from '../story-frame';
import { useMuted } from './use-sound';
import type { Shown } from './viewer-state';

export type Ready = { id: string; video?: HTMLVideoElement };

const isPostGone = (links: Links) => 'post' in links && !links.post;
// nothing has to load in place of a post that is gone
const stepWith = (links: Links) => (isPostGone(links) ? 'ready' : 'loading');

type Props = {
  item: Shown;
  // the message the Story was opened from
  message?: string;
  // false for the next Story, which only loads
  open: boolean;
  onLinks: (id: string, links: Links) => void;
  // there are no links for this Story any more
  onGone: (id: string) => void;
  // which Story is open and has loaded, with its video if it is one; nothing when it is left
  onReady: (ready?: Ready) => void;
  // leaves the viewer for this page
  onVisit: (href: string) => void;
};

// The file of one Story: it asks for the links when it is about to be loaded (ADR-0015).
// They work for 15 minutes: when they have expired, it asks for new ones once (010-AC60).
export function StoryMedia({ item: { author, story, links }, message, open, onLinks, onGone, onReady, onVisit }: Props) {
  const t = useT();
  const dispatch = useAppDispatch();
  const [step, setStep] = useState<'asking' | 'loading' | 'ready' | 'failed' | 'gone'>(links ? stepWith(links) : 'asking');
  const [isRenewed, setIsRenewed] = useState(false);
  const waking = useWaking(step === 'asking');
  const [muted] = useMuted();
  const video = useRef<HTMLVideoElement>(null);
  const { id } = story;

  useEffect(() => {
    if (step !== 'asking') return;
    let isLeft = false;
    const { getLinks, getStoryOfMessage } = storiesApi.endpoints;
    const options = { forceRefetch: true, subscribe: false };
    const asked = message
      ? dispatch(getStoryOfMessage.initiate(message, options)).then(({ data, error }) => ({ data: data?.links, error }))
      : dispatch(getLinks.initiate(id, options));
    void asked.then(({ data, error }) => {
      if (isLeft) return;
      if (errorData(error).code === 'not_found') {
        setStep('gone');
        return onGone(id);
      }
      if (error || !data) return setStep('failed');
      onLinks(id, data);
      setStep(stepWith(data));
    });
    return () => {
      isLeft = true;
    };
  }, [step, id, message, dispatch, onLinks, onGone]);

  useEffect(() => {
    if (!open || step !== 'ready') return;
    onReady({ id, video: video.current ?? undefined });
    return () => onReady();
  }, [open, step, id, onReady]);

  const onLoad = () => setStep('ready');
  const onError = () => (isRenewed ? setStep('failed') : renew());
  // a new tab leaves the viewer as it is
  const visit = (event: React.MouseEvent, href: string) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    onVisit(href);
  };
  const renew = () => {
    setIsRenewed(true);
    setStep('asking');
  };

  return (
    <div hidden={!open} data-state={step} className="absolute inset-0">
      {(step === 'asking' || step === 'loading') && (
        <div aria-hidden className="absolute inset-0 flex items-center justify-center bg-muted">
          {!waking && <Spinner className="size-11" />}
        </div>
      )}
      {links && 'post' in links && (step === 'loading' || step === 'ready') && (
        <PostPlace>
          {links.post ? (
            <Link
              href={`/p/${links.post.id}`}
              prefetch={false}
              aria-label={t('story.openPost', { username: links.post.username })}
              onClick={(event) => visit(event, `/p/${links.post!.id}`)}
              className="pointer-events-auto rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <PostInStory post={links.post} onLoad={onLoad} onError={onError} />
            </Link>
          ) : (
            <p data-post="gone" className="rounded-lg bg-muted px-4 py-3 text-sm">
              {t('chat.postUnavailable')}
            </p>
          )}
        </PostPlace>
      )}
      {links && 'file' in links && (step === 'loading' || step === 'ready') && (
        story.kind === 'video' ? (
          <video
            ref={video}
            src={links.file}
            // the first frame, until the video itself is there
            poster={links.cover ?? undefined}
            aria-label={t('story.video', { username: author })}
            preload="auto"
            muted={muted}
            playsInline
            // not `loadeddata`: a phone does not load more until the video plays
            onLoadedMetadata={onLoad}
            onError={onError}
            className="absolute inset-0 size-full object-contain"
          />
        ) : (
          <StoryPicture src={links.file} alt={t('story.photo', { username: author })} onLoad={onLoad} onError={onError} />
        )
      )}
      {step === 'ready' && (
        // above the place of presses: only the stickers take them away from it
        <StickerLayer className="z-1">
          {story.mentions.map((mention) => (
            <Sticker key={mention.username} mention={mention}>
              <Link
                href={`/${mention.username}`}
                onClick={(event) => visit(event, `/${mention.username}`)}
                className="pointer-events-auto outline-none after:absolute after:inset-0 after:rounded-[2cqw] focus-visible:after:ring-2 focus-visible:after:ring-ring"
              >
                {nameTag(mention.username)}
              </Link>
            </Sticker>
          ))}
        </StickerLayer>
      )}
      {waking && <WakingMessage className="absolute inset-0 flex items-center px-4" />}
      {(step === 'failed' || step === 'gone') && (
        // a press beside the button still turns over
        <div role="alert" className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-background px-4 text-center text-sm">
          <p>{t(step === 'gone' ? 'story.unavailable' : 'story.failed')}</p>
          {step === 'failed' && (
            <Button onClick={renew} className="pointer-events-auto">
              {t('action.retry')}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
