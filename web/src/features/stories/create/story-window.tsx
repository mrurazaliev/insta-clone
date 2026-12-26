'use client';

import { Images, X } from 'lucide-react';
import { useImperativeHandle, useState } from 'react';
import { errorData } from '@/shared/api/api-error';
import { useT } from '@/shared/lib/i18n/use-t';
import { photoTypes } from '@/shared/lib/photo-file';
import { useFileDrop } from '@/shared/lib/use-file-drop';
import { useLeaveWarning } from '@/shared/lib/use-leave-warning';
import { Button } from '@/shared/ui/button';
import { ChangeError } from '@/shared/ui/change-error';
import { Confirm } from '@/shared/ui/confirm';
import { Dialog } from '@/shared/ui/dialog';
import { FilesButton } from '@/shared/ui/files-button';
import { WakingMessage } from '@/shared/ui/waking-message';
import { WindowFooter } from '@/shared/ui/window-footer';
import type { Story } from '../api';
import { nameTag, Sticker, StickerLayer, StoryFrame, StoryPicture } from '../story-frame';
import type { FileProblem as Reason, Problem } from './draft';
import { MentionField } from './mention-field';
import { MovableSticker } from './sticker';
import { maxMentions } from './sticker-place';
import { videoTypes } from './read-file';
import { notPrepared, usePublishStory } from './use-publish-story';
import { useStoryDraft } from './use-story-draft';

// `tryClose` says whether the window may close now, and asks the person when something would be lost
export type StoryWindowHandle = { tryClose: () => boolean };
type Props = { ref: React.Ref<StoryWindowHandle>; onClose: () => void; onPublished: (story?: Story) => void };

const fileTypes = `${photoTypes},${videoTypes}`;

const isRefused = (code?: string) => code === 'photo_rejected' || code === 'video_rejected';

// The server looks at the prepared video and not at the chosen file, so its other reasons say nothing to the author.
const reasonForVideo = (reason: string): Reason => (reason === 'length' ? 'videoLength' : 'broken');

// The window of a new Story: one file in its frame.
export function StoryWindow({ ref, onClose, onPublished }: Props) {
  const t = useT();
  const { draft, dispatch, addFiles, reading } = useStoryDraft();
  const { publish, cancel, clearError, isSending, isUnknown, waking, percent, error } = usePublishStory(draft, onPublished);
  const [isAsking, setIsAsking] = useState(false);
  const [isMentioning, setIsMentioning] = useState(false);
  const [added, setAdded] = useState<string>();
  const { chosen, mentions, several } = draft;
  const hasContent = chosen !== undefined;
  // the Story may exist, so what is in the window cannot be changed any more
  const locked = isSending || isUnknown;

  const { code, reason } = errorData(error);
  // the server looks at the file too, and its word is the last one
  const refused = chosen && isRefused(code) && reason ? { file: chosen.file.name, reason: chosen.video ? reasonForVideo(reason) : reason } : undefined;
  const problem = refused ?? (error || locked ? undefined : draft.problem);
  // while the Story may exist, the repeat is the only way on
  const canRepeat = isUnknown || code !== 'too_many_requests';

  const tryClose = () => {
    if (isSending) return false;
    if (hasContent) setIsAsking(true);
    return !hasContent;
  };
  useImperativeHandle(ref, () => ({ tryClose }));

  useLeaveWarning(hasContent);

  const choose = (files: File[]) => {
    if (locked || files.length === 0) return;
    // the message is about what was in the window before
    clearError();
    void addFiles(files);
  };
  useFileDrop(choose);

  const pick = (username: string) => {
    dispatch({ type: 'mentioned', username });
    setAdded(username);
    setIsMentioning(false);
  };

  const retry = (
    <Button variant="ghost" onClick={publish} className="text-foreground">
      {t('action.retry')}
    </Button>
  );

  return (
    <Dialog title={t('newStory.title')} locked={isSending} onClose={() => tryClose() && onClose()}>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
        {problem && <FileProblem problem={problem} />}
        {several && !locked && (
          <p role="status" className="text-center text-sm">
            {t('newStory.oneFile')}
          </p>
        )}
        <ChangeError error={refused ? undefined : error} failed={code === notPrepared ? 'newStory.notPrepared' : 'error.send'}>
          {canRepeat && retry}
        </ChangeError>
        {/* the repeat was cancelled, but the Story may exist */}
        {isUnknown && !isSending && !error && <div className="text-center">{retry}</div>}
        {chosen?.video?.losesSound && (
          <p role="status" className="text-center text-sm">
            {t('newStory.noSound')}
          </p>
        )}
        {waking && <WakingMessage className="text-sm" />}

        {chosen ? (
          <>
            {/* above the frame: under it the names would be out of the window */}
            {isMentioning && !locked && (
              mentions.length < maxMentions ? (
                <MentionField without={mentions.map(({ username }) => username)} onPick={pick} />
              ) : (
                <p role="alert" className="text-center text-sm text-danger">
                  {t('newStory.tooManyMentions')}
                </p>
              )
            )}
            {/* never so high that the buttons are out of the window */}
            <StoryFrame color={chosen.color} className="mx-auto h-[56dvh] shrink-0 rounded-lg">
              {chosen.video && !locked ? (
                <video
                  src={chosen.video.url}
                  poster={chosen.preview}
                  aria-label={chosen.file.name}
                  autoPlay
                  muted
                  loop
                  playsInline
                  className="absolute inset-0 size-full object-contain"
                />
              ) : (
                // a playing video would slow the preparing down
                <StoryPicture src={chosen.preview} alt={chosen.file.name} />
              )}
              <StickerLayer>
                {mentions.map((mention) =>
                  locked ? (
                    <Sticker key={mention.username} mention={mention} />
                  ) : (
                    <MovableSticker
                      key={mention.username}
                      mention={mention}
                      isNew={mention.username === added}
                      onMove={(place) => dispatch({ type: 'moved', username: mention.username, place })}
                    />
                  ),
                )}
              </StickerLayer>
            </StoryFrame>
            {!isUnknown && (
              <div className="flex items-center justify-center gap-2">
                <FilesButton accept={fileTypes} variant="ghost" onFiles={choose} reading={reading} disabled={isSending}>
                  {t('newStory.another')}
                </FilesButton>
                <Button variant="ghost" aria-expanded={isMentioning} disabled={isSending} onClick={() => setIsMentioning(!isMentioning)}>
                  {t('newStory.mention')}
                </Button>
              </div>
            )}
            {!locked && mentions.length > 0 && (
              <ul className="flex flex-wrap justify-center gap-2">
                {mentions.map(({ username }) => (
                  <li key={username} className="min-w-0">
                    <Button
                      variant="ghost"
                      aria-label={t('newStory.unmention', { username })}
                      onClick={() => dispatch({ type: 'unmentioned', username })}
                      className="max-w-full bg-muted"
                    >
                      <span className="truncate">{nameTag(username)}</span>
                      <X aria-hidden className="size-4 shrink-0" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 py-16 text-center">
            <Images aria-hidden className="size-16 stroke-1" />
            <p className="text-lg">{t('newStory.drop')}</p>
            <FilesButton accept={fileTypes} onFiles={choose} reading={reading}>
              {t('create.select')}
            </FilesButton>
          </div>
        )}
      </div>

      {isSending && (
        <WindowFooter>
          {/* not in the place of «Share»: a double click would cancel at once */}
          {cancel && (
            <Button variant="ghost" onClick={cancel}>
              {t('action.cancel')}
            </Button>
          )}
          {/* a screen reader does not read every percent aloud */}
          <p role="status" aria-live={percent === undefined ? 'polite' : 'off'} className="ml-auto py-2 text-sm">
            {percent === undefined ? t('newStory.sending') : t('newStory.preparing', { n: percent })}
          </p>
        </WindowFooter>
      )}
      {chosen && !locked && (
        <WindowFooter>
          <Button className="ml-auto" disabled={reading} onClick={publish}>
            {t('create.share')}
          </Button>
        </WindowFooter>
      )}

      {isAsking && (
        <Confirm question={t('post.discard')} action={t('action.discard')} onConfirm={onClose} onCancel={() => setIsAsking(false)} />
      )}
    </Dialog>
  );
}

// Why the chosen file was not taken.
function FileProblem({ problem: { file, reason } }: { problem: Problem }) {
  const t = useT();

  return (
    <p role="alert" className="text-center text-sm wrap-anywhere text-danger">
      {t(`newStory.${reason}`, { file })}
    </p>
  );
}
