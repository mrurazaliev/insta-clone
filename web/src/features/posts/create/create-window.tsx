'use client';

import { usePathname, useRouter } from 'next/navigation';
import { createContext, useContext, useEffect, useState } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { useAppDispatch } from '@/shared/store/hooks';
import { Button } from '@/shared/ui/button';
import { Dialog } from '@/shared/ui/dialog';
import { showNewPost, type Post } from '../api';
import { ArrangePhotos } from './arrange-photos';
import { ChoosePhotos } from './choose-photos';
import { FileProblems } from './file-problems';
import { useDraft } from './use-draft';
import { usePublish } from './use-publish';
import { WindowFooter } from './window-footer';
import { WriteCaption } from './write-caption';

const OpenWindow = createContext(() => {});

// Opens the window of a new post.
export const useOpenCreateWindow = () => useContext(OpenWindow);

// The window of a new post, one for the whole site: the menu and the empty feed open it.
export function CreateWindowProvider({ children }: { children: React.ReactNode }) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const path = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const [open] = useState(() => () => setIsOpen(true));

  // Home with the new post at the top (005-AC80)
  const onPublished = (post?: Post) => {
    if (post) dispatch(showNewPost(post));
    setIsOpen(false);
    if (path === '/') window.scrollTo(0, 0);
    else router.push('/');
  };

  return (
    <OpenWindow value={open}>
      {children}
      {isOpen && <CreateWindow onClose={() => setIsOpen(false)} onPublished={onPublished} />}
    </OpenWindow>
  );
}

type Props = { onClose: () => void; onPublished: (post?: Post) => void };

function CreateWindow({ onClose, onPublished }: Props) {
  const t = useT();
  const { draft, dispatch, addFiles, reading } = useDraft();
  const publishing = usePublish(draft, onPublished);
  const { isSending, isUnknown } = publishing;

  // anywhere on the page: a file dropped beside the window would open instead of the site
  useEffect(() => {
    const onDrag = (event: DragEvent) => {
      if (!event.dataTransfer?.types.includes('Files')) return;
      event.preventDefault();
      if (event.type === 'drop' && !isSending && !isUnknown) addFiles([...event.dataTransfer.files]);
    };
    document.addEventListener('dragover', onDrag);
    document.addEventListener('drop', onDrag);
    return () => {
      document.removeEventListener('dragover', onDrag);
      document.removeEventListener('drop', onDrag);
    };
  });

  const wentTo = (step: typeof draft.step) => () => dispatch({ type: 'wentTo', step });

  return (
    <Dialog title={t('create.title')} locked={isSending} onClose={() => !isSending && onClose()}>
      {draft.step === 'caption' ? (
        <WriteCaption draft={draft} dispatch={dispatch} publishing={publishing} reading={reading} />
      ) : (
        <>
          <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
            <FileProblems problems={draft.problems} tooMany={draft.tooMany} />
            {draft.step === 'choose' ? (
              <ChoosePhotos onFiles={addFiles} reading={reading} />
            ) : (
              <ArrangePhotos draft={draft} dispatch={dispatch} onFiles={addFiles} reading={reading} />
            )}
          </div>

          {draft.photos.length > 0 && (
            <WindowFooter>
              {draft.step === 'arrange' && (
                <Button variant="ghost" onClick={wentTo('choose')}>
                  {t('create.back')}
                </Button>
              )}
              <Button className="ml-auto" disabled={reading} onClick={wentTo(draft.step === 'choose' ? 'arrange' : 'caption')}>
                {t('create.next')}
              </Button>
            </WindowFooter>
          )}
        </>
      )}
    </Dialog>
  );
}
