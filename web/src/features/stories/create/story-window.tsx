'use client';

import { Images } from 'lucide-react';
import { useImperativeHandle, useState } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { photoTypes } from '@/shared/lib/photo-file';
import { useFileDrop } from '@/shared/lib/use-file-drop';
import { useLeaveWarning } from '@/shared/lib/use-leave-warning';
import { Button } from '@/shared/ui/button';
import { Confirm } from '@/shared/ui/confirm';
import { Dialog } from '@/shared/ui/dialog';
import { FilesButton } from '@/shared/ui/files-button';
import { WindowFooter } from '@/shared/ui/window-footer';
import { StoryFrame, StoryPicture } from '../story-frame';
import type { Problem } from './draft';
import { usePublishStory } from './use-publish-story';
import { useStoryDraft } from './use-story-draft';

// `tryClose` says whether the window may close now, and asks the person when something would be lost
export type StoryWindowHandle = { tryClose: () => boolean };
type Props = { ref: React.Ref<StoryWindowHandle>; onClose: () => void; onPublished: () => void };

// The window of a new Story: one file in its frame.
export function StoryWindow({ ref, onClose, onPublished }: Props) {
  const t = useT();
  const { draft, addFiles, reading } = useStoryDraft();
  const { publish, isSending } = usePublishStory(draft, onPublished);
  const [isAsking, setIsAsking] = useState(false);
  const { chosen, problem, several } = draft;
  const hasContent = chosen !== undefined;

  const tryClose = () => {
    if (isSending) return false;
    if (hasContent) setIsAsking(true);
    return !hasContent;
  };
  useImperativeHandle(ref, () => ({ tryClose }));

  useLeaveWarning(hasContent);
  useFileDrop((files) => {
    if (!isSending) void addFiles(files);
  });

  return (
    <Dialog title={t('newStory.title')} locked={isSending} onClose={() => tryClose() && onClose()}>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
        {problem && <FileProblem problem={problem} />}
        {several && (
          <p role="status" className="text-center text-sm">
            {t('newStory.oneFile')}
          </p>
        )}

        {chosen ? (
          <>
            {/* never so high that the buttons are out of the window */}
            <StoryFrame color={chosen.color} className="mx-auto h-[56dvh] shrink-0 rounded-lg">
              <StoryPicture src={chosen.preview} alt={chosen.file.name} />
            </StoryFrame>
            <div className="flex items-center justify-center gap-2">
              <FilesButton accept={photoTypes} variant="ghost" onFiles={addFiles} reading={reading} disabled={isSending}>
                {t('newStory.another')}
              </FilesButton>
            </div>
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 py-16 text-center">
            <Images aria-hidden className="size-16 stroke-1" />
            <p className="text-lg">{t('newStory.drop')}</p>
            <FilesButton accept={photoTypes} onFiles={addFiles} reading={reading}>
              {t('create.select')}
            </FilesButton>
          </div>
        )}
      </div>

      {chosen && (
        <WindowFooter>
          {isSending ? (
            <p role="status" className="ml-auto py-2 text-sm">
              {t('newStory.sending')}
            </p>
          ) : (
            <Button className="ml-auto" disabled={reading} onClick={publish}>
              {t('create.share')}
            </Button>
          )}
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
