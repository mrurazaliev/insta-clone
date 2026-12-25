'use client';

import { Ellipsis } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { buttonVariants } from '@/shared/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/shared/ui/dropdown-menu';
import { DeleteStory } from './delete-story';

type Props = {
  id: string;
  // the Story stands still while the menu or the question is open (010-AC53)
  onBusy: (busy: boolean) => void;
  onDeleted: (id: string) => void;
};

// «…» on one's own Story.
export function StoryOptions({ id, onBusy, onDeleted }: Props) {
  const t = useT();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const isChosen = useRef(false);
  const [isAsking, setIsAsking] = useState(false);
  const busy = isMenuOpen || isAsking;

  useEffect(() => {
    if (!busy) return;
    onBusy(true);
    return () => onBusy(false);
  }, [busy, onBusy]);

  // the menu has closed and gives the focus back to «…», so the question will return it there too
  const ask = () => {
    if (isChosen.current) setIsAsking(true);
    isChosen.current = false;
  };

  return (
    <>
      <DropdownMenu open={isMenuOpen} onOpenChange={setIsMenuOpen}>
        <DropdownMenuTrigger
          aria-label={t('story.options')}
          title={t('story.options')}
          className={buttonVariants({ variant: 'ghost', size: 'icon' })}
        >
          <Ellipsis aria-hidden className="size-5" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" onCloseAutoFocus={ask}>
          <DropdownMenuItem onSelect={() => (isChosen.current = true)} className="text-danger">
            {t('action.delete')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {isAsking && (
        <DeleteStory
          id={id}
          onClose={() => setIsAsking(false)}
          onDeleted={() => {
            setIsAsking(false);
            onDeleted(id);
          }}
        />
      )}
    </>
  );
}
