'use client';

import { usePathname } from 'next/navigation';
import { Dialog } from 'radix-ui';
import { useRef, useState } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { cn } from '@/shared/lib/utils';
import { useReturnFocus } from '@/shared/ui/use-return-focus';
import type { Post } from '../api';

type Choice = 'edit' | 'delete' | 'open';
type Props = { post: Post; onChoose: (choice: Choice) => void; onClose: () => void };

// The window that «…» opens. A choice is told when the menu has closed and the focus is on «…» again:
// the window that opens next will return it there too.
export function PostMenu({ post, onChoose, onClose }: Props) {
  const t = useT();
  const focus = useReturnFocus();
  const address = `/p/${post.id}`;
  const isOpenAlready = usePathname() === address;
  const chosen = useRef<Choice>(undefined);
  const [isOpen, setIsOpen] = useState(true);
  const [copied, setCopied] = useState<boolean>();

  const choose = (choice: Choice) => {
    chosen.current = choice;
    setIsOpen(false);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin + address);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <Dialog.Root open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/60" />
        <Dialog.Content
          aria-describedby={undefined}
          onOpenAutoFocus={focus.onOpenAutoFocus}
          onCloseAutoFocus={(event) => {
            focus.onCloseAutoFocus(event);
            if (chosen.current) onChoose(chosen.current);
          }}
          className="fixed top-1/2 left-1/2 z-50 flex w-[min(24rem,calc(100vw-2rem))] -translate-1/2 flex-col divide-y overflow-hidden rounded-xl bg-popover text-popover-foreground shadow-lg outline-none"
        >
          <Dialog.Title className="sr-only">{t('post.options')}</Dialog.Title>
          {post.own && (
            <>
              <Item onClick={() => choose('delete')} className="font-semibold text-danger">
                {t('action.delete')}
              </Item>
              <Item onClick={() => choose('edit')}>{t('post.edit')}</Item>
            </>
          )}
          {!isOpenAlready && <Item onClick={() => choose('open')}>{t('post.goTo')}</Item>}
          <Item onClick={copy}>{t('post.copyLink')}</Item>
          <p role="status" className="p-3 text-center text-sm empty:hidden">
            {copied && t('post.linkCopied')}
          </p>
          {copied === false && (
            <p role="alert" className="p-3 text-center text-sm text-danger">
              {t('post.linkNotCopied')}
            </p>
          )}
          <Item onClick={onClose}>{t('action.cancel')}</Item>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

const Item = ({ className, ...props }: React.ComponentProps<'button'>) => (
  <button
    type="button"
    className={cn('min-h-12 px-4 text-sm outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset', className)}
    {...props}
  />
);
