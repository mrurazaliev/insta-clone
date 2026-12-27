'use client';

import { useState } from 'react';
import { errorData } from '@/shared/api/api-error';
import { useChange } from '@/shared/api/use-change';
import { BetweenFeaturesProvider, useBetweenFeatures } from '@/shared/lib/between-features';
import type { TextKey } from '@/shared/lib/i18n';
import { useT } from '@/shared/lib/i18n/use-t';
import { useBackGuard } from '@/shared/lib/use-back-guard';
import { cn } from '@/shared/lib/utils';
import { useAppDispatch } from '@/shared/store/hooks';
import { Button } from '@/shared/ui/button';
import { ChangeError } from '@/shared/ui/change-error';
import { Dialog } from '@/shared/ui/dialog';
import { LoadState } from '@/shared/ui/load-state';
import { Spinner } from '@/shared/ui/spinner';
import { WakingMessage } from '@/shared/ui/waking-message';
import { WindowFooter } from '@/shared/ui/window-footer';
import { showOwnRing, useCreateStoryMutation, useGetPostCardQuery, type Story } from '../api';
import { colorOfPost, PostInStory, PostPlace } from '../post-in-story';
import { StoryFrame } from '../story-frame';

// after these answers a repeat does not help
const refusals: Record<string, TextKey | undefined> = {
  attachment_gone: 'chat.postUnavailable',
  forbidden: 'newStory.privatePost',
};

// Lets a post be put into one's own Story from any place of the site.
export function SharePostProvider({ children }: { children: React.ReactNode }) {
  const others = useBetweenFeatures();
  const [postId, setPostId] = useState<string>();
  const { enter, leave } = useBackGuard(() => {
    setPostId(undefined);
    return true;
  });

  const addToStory = (id: string) => {
    enter();
    setPostId(id);
  };
  const close = () => {
    setPostId(undefined);
    void leave();
  };

  return (
    <BetweenFeaturesProvider value={{ ...others, addToStory }}>
      {children}
      {postId && <SharePostWindow postId={postId} onClose={close} />}
    </BetweenFeaturesProvider>
  );
}

// The Story as others will see it, and the button that publishes it.
function SharePostWindow({ postId, onClose }: { postId: string; onClose: () => void }) {
  const t = useT();
  const dispatch = useAppDispatch();
  const card = useGetPostCardQuery(postId);
  const [createStory] = useCreateStoryMutation();
  const { run, state, waking } = useChange();
  // one for the whole window, so a repeated sending never makes a second Story (ADR-0013)
  const [requestId] = useState(() => crypto.randomUUID());
  const [error, setError] = useState<unknown>();
  // stays during the next try, so the button keeps its width
  const [hasFailed, setHasFailed] = useState(false);
  const isSending = state !== 'idle';
  const refusal = refusals[errorData(error ?? card.error).code ?? ''];

  const publish = async () => {
    setError(undefined);
    const result = await run<Story>(() => createStory({ requestId, post: postId }));
    if (!result) return;
    if (result.data) dispatch(showOwnRing());
    // `not_found`: a lost request had published it, and it is deleted since
    if (result.data || errorData(result.error).code === 'not_found') onClose();
    else {
      setError(result.error);
      setHasFailed(true);
    }
  };

  return (
    <Dialog title={t('newStory.title')} locked={isSending} onClose={() => !isSending && onClose()}>
      {refusal ? (
        <p role="alert" className="px-4 py-16 text-center">
          {t(refusal)}
        </p>
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void publish();
          }}
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
            <ChangeError error={error} failed="error.send" />
            {waking && <WakingMessage className="text-sm" />}
            <LoadState request={card}>
              {(post) => (
                <StoryFrame color={colorOfPost} className="mx-auto h-[56dvh] shrink-0 rounded-lg">
                  <PostPlace>
                    <PostInStory post={post} />
                  </PostPlace>
                </StoryFrame>
              )}
            </LoadState>
          </div>
          <WindowFooter>
            <Button type="submit" className="relative ml-auto" disabled={!card.data || isSending}>
              <span className={cn(isSending && 'invisible')}>{t(hasFailed ? 'action.retry' : 'newStory.share')}</span>
              {isSending && <Spinner label={t('newStory.sending')} className="absolute size-5 text-inherit" />}
            </Button>
          </WindowFooter>
        </form>
      )}
    </Dialog>
  );
}
