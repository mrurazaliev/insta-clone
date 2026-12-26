'use client';

import { Check, SmilePlus } from 'lucide-react';
import { useState } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { isOneEmoji } from '@/shared/lib/one-emoji';
import { Button } from '@/shared/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/shared/ui/popover';
import { TextField } from '@/shared/ui/text-field';

const usual = ['❤️', '😂', '😮', '😢', '😡', '👍'];

type Props = { mine?: string; disabled: boolean; onPick: (emoji: string) => void };

// The button beside a message: six usual emoji and a field for any other.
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
      <PopoverContent aria-label={t('chat.react')} className="flex w-65 flex-col gap-2">
        <div className="flex">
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
        </div>
        <AnotherEmoji onPick={pick} />
      </PopoverContent>
    </Popover>
  );
}

function AnotherEmoji({ onPick }: { onPick: (emoji: string) => void }) {
  const t = useT();
  const [typed, setTyped] = useState('');
  const [isWrong, setIsWrong] = useState(false);

  const submit = () => {
    const emoji = typed.trim();
    if (isOneEmoji(emoji)) onPick(emoji);
    else setIsWrong(true);
  };

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <TextField
        label={t('chat.anotherEmoji')}
        value={typed}
        onChange={(event) => {
          setTyped(event.target.value);
          setIsWrong(false);
        }}
        error={isWrong ? t('chat.oneEmoji') : undefined}
        autoComplete="off"
        enterKeyHint="done"
        end={
          <Button type="submit" variant="ghost" size="icon" aria-label={t('chat.react')} title={t('chat.react')}>
            <Check aria-hidden className="size-4" />
          </Button>
        }
      />
    </form>
  );
}
