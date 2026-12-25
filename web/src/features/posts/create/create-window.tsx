'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { Button } from '@/shared/ui/button';
import { Dialog } from '@/shared/ui/dialog';
import { ArrangePhotos } from './arrange-photos';
import { ChoosePhotos } from './choose-photos';
import { FileProblems } from './file-problems';
import { useDraft } from './use-draft';

const OpenWindow = createContext(() => {});

// Opens the window of a new post.
export const useOpenCreateWindow = () => useContext(OpenWindow);

// The window of a new post, one for the whole site: the menu and the empty feed open it.
export function CreateWindowProvider({ children }: { children: React.ReactNode }) {
  const t = useT();
  const [isOpen, setIsOpen] = useState(false);
  const [open] = useState(() => () => setIsOpen(true));

  return (
    <OpenWindow value={open}>
      {children}
      <Dialog open={isOpen} onClose={() => setIsOpen(false)} title={t('create.title')}>
        <Steps />
      </Dialog>
    </OpenWindow>
  );
}

function Steps() {
  const t = useT();
  const { draft, dispatch, addFiles, reading } = useDraft();

  // anywhere on the page: a file dropped beside the window would open instead of the site
  useEffect(() => {
    const onDrag = (event: DragEvent) => {
      if (!event.dataTransfer?.types.includes('Files')) return;
      event.preventDefault();
      if (event.type === 'drop') addFiles([...event.dataTransfer.files]);
    };
    document.addEventListener('dragover', onDrag);
    document.addEventListener('drop', onDrag);
    return () => {
      document.removeEventListener('dragover', onDrag);
      document.removeEventListener('drop', onDrag);
    };
  });

  const isEmpty = draft.photos.length === 0;

  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
        {draft.step === 'choose' ? (
          <ChoosePhotos onFiles={addFiles} reading={reading} />
        ) : (
          <ArrangePhotos draft={draft} dispatch={dispatch} onFiles={addFiles} reading={reading} />
        )}
        <FileProblems problems={draft.problems} tooMany={draft.tooMany} />
      </div>

      {!isEmpty && (
        <footer className="flex shrink-0 justify-between border-t p-3">
          {draft.step === 'arrange' ? (
            <Button variant="ghost" onClick={() => dispatch({ type: 'wentTo', step: 'choose' })}>
              {t('create.back')}
            </Button>
          ) : (
            <Button className="ml-auto" onClick={() => dispatch({ type: 'wentTo', step: 'arrange' })}>
              {t('create.next')}
            </Button>
          )}
        </footer>
      )}
    </>
  );
}
