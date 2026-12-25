'use client';

import { X } from 'lucide-react';
import { Dialog as Primitive } from 'radix-ui';
import { useRef } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { buttonVariants } from './button';

type Props = {
  title: string;
  onClose: () => void;
  // something is being sent: the cross does not work
  locked?: boolean;
  children: React.ReactNode;
};

// A window above the page, open while it is rendered. On a phone it takes the whole screen. The focus stays inside.
// A click beside it does not close it: too easy to lose what was done.
export function Dialog({ title, onClose, locked, children }: Props) {
  const t = useT();
  const opener = useRef<Element>(null);

  // back to the button that opened the window, or to the content of the page when it is gone (005-AC70)
  const returnFocus = (event: Event) => {
    event.preventDefault();
    const button = opener.current;
    const target = button !== document.body && button?.checkVisibility() ? button : document.querySelector('main');
    (target as HTMLElement | null)?.focus();
  };

  return (
    <Primitive.Root open onOpenChange={(isOpen) => !isOpen && onClose()}>
      <Primitive.Portal>
        <Primitive.Overlay className="fixed inset-0 z-40 bg-black/60" />
        <Primitive.Content
          aria-describedby={undefined}
          onOpenAutoFocus={() => {
            opener.current = document.activeElement;
          }}
          onCloseAutoFocus={returnFocus}
          onInteractOutside={(event) => event.preventDefault()}
          className="fixed inset-0 z-50 flex flex-col bg-popover text-popover-foreground outline-none md:inset-auto md:top-1/2 md:left-1/2 md:max-h-[92dvh] md:w-[32rem] md:-translate-1/2 md:rounded-xl"
        >
          <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b pr-2 pl-4">
            <Primitive.Title className="truncate font-semibold">{title}</Primitive.Title>
            <Primitive.Close
              disabled={locked}
              aria-label={t('action.close')}
              title={t('action.close')}
              className={buttonVariants({ variant: 'ghost', size: 'icon' })}
            >
              <X aria-hidden className="size-5" />
            </Primitive.Close>
          </header>
          {children}
        </Primitive.Content>
      </Primitive.Portal>
    </Primitive.Root>
  );
}
