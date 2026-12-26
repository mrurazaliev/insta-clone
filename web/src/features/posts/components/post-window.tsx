'use client';

import { X } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { Dialog } from 'radix-ui';
import { createContext, useContext, useEffect, useRef } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { buttonVariants } from '@/shared/ui/button';
import { cn } from '@/shared/lib/utils';
import { useReturnFocus } from '@/shared/ui/use-return-focus';
import { PostScreen } from './post-screen';

// Closes the window that a post is open in; nothing on the post's own page.
const ClosePost = createContext<(() => void) | undefined>(undefined);
export const useClosePost = () => useContext(ClosePost);

// A post above the page it was opened from. The window is a step in the history, so it closes by going back:
// the page below, its scroll and its address are as they were (plan 023, D1 and D2).
// Next.js keeps the window when a link leads to another page, so it is shown only at its own address. A page for all
// other addresses instead (`[...rest]`) would also claim /login and /register, and they would not be found.
export function PostWindow({ id }: { id: string }) {
  const t = useT();
  const focus = useReturnFocus();
  const close = useGoBackOnce();
  const path = usePathname();
  if (path !== `/p/${id}`) return null;

  return (
    <Dialog.Root open onOpenChange={(isOpen) => !isOpen && close()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-30 bg-black/60" />
        <Dialog.Content
          aria-describedby={undefined}
          {...focus}
          className="fixed inset-0 z-30 overflow-y-auto bg-background outline-none [--height:min(92dvh,56rem)] md:m-auto md:h-fit md:w-fit md:min-w-96 md:overflow-visible md:rounded-xl md:[--width:calc(100vw-7rem)]"
        >
          <Dialog.Title className="sr-only">{t('post.window')}</Dialog.Title>
          <div className="sticky top-0 z-10 flex justify-end border-b bg-background p-1 md:contents">
            <Dialog.Close
              aria-label={t('action.close')}
              title={t('action.close')}
              className={cn(buttonVariants({ variant: 'ghost', size: 'icon' }), 'md:fixed md:top-2 md:right-2 md:text-white md:hover:bg-white/20')}
            >
              <X aria-hidden className="size-5" />
            </Dialog.Close>
          </div>
          <ClosePost value={close}>
            <PostScreen id={id} />
          </ClosePost>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

// Pressed twice, it goes back once. The person may stay because of an unsent text, then it works again.
function useGoBackOnce() {
  const isLeaving = useRef(false);

  useEffect(() => {
    const onPopState = () => {
      isLeaving.current = false;
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  return () => {
    if (isLeaving.current) return;
    isLeaving.current = true;
    window.history.back();
  };
}
