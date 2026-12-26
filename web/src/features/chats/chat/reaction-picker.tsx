'use client';

import { SmilePlus } from 'lucide-react';
import { useState } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { Button } from '@/shared/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/shared/ui/popover';

const usual = ['❤️', '😂', '😮', '😢', '😡', '👍'];

type Props = { mine?: string; disabled: boolean; onPick: (emoji: string) => void };

// The button beside a message: the six emoji to choose from.
export function ReactionPicker({ mine, disabled, onPick }: Props) {
  const t = useT();
  const [isOpen, setIsOpen] = useState(false);

  const pick = (emoji: string) => {
    setIsOpen(false);
    onPick(emoji);
  };

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          disabled={disabled}
          aria-label={t('chat.react')}
          title={t('chat.react')}
          className="size-8 shrink-0 rounded-full text-muted-foreground"
        >
          <SmilePlus aria-hidden className="size-4" />
        </Button>
      </PopoverTrigger>
      <PopoverContent aria-label={t('chat.react')} className="flex">
        {usual.map((emoji) => (
          <Button
            key={emoji}
            variant="ghost"
            size="icon"
            aria-pressed={emoji === mine}
            className="text-xl aria-pressed:bg-muted"
            onClick={() => pick(emoji)}
          >
            {emoji}
          </Button>
        ))}
      </PopoverContent>
    </Popover>
  );
}
