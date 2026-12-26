'use client';

import { Smile } from 'lucide-react';
import { useState } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { Button } from '@/shared/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/shared/ui/popover';

// ten in a row
const usual = [
  '😀 😃 😄 😁 😆 😅 😂 🤣 😊 😇',
  '🙂 😉 😍 🥰 😘 😋 😜 🤪 😎 🤩',
  '🥳 😏 😒 😔 😢 😭 😤 😡 🤯 😳',
  '🥺 😱 😴 🤔 🤫 🙄 😬 🤗 🤭 😮',
  '👍 👎 👌 ✌️ 🤞 🤙 👋 👏 🙌 🙏',
  '💪 👀 👑 💯 🔥 ✨ ⭐ 🌟 ⚡ 💥',
  '❤️ 🧡 💛 💚 💙 💜 🖤 🤍 💔 💕',
  '🎉 🎂 🎁 🎈 🎄 🎵 📷 🎬 ⚽ 🏆',
  '🐶 🐱 🐻 🦁 🐼 🦋 🌸 🌹 🌻 🌿',
  '☀️ 🌙 🌈 ☁️ ❄️ 🌊 ☕ 🍕 🍎 ✈️',
].flatMap((row) => row.split(' '));

// `onClosed` comes when the list has closed: the place of the focus is there.
type Props = { label?: string; disabled?: boolean; onPick: (emoji: string) => void; onClosed: () => void };

export function EmojiPicker({ label, disabled, onPick, onClosed }: Props) {
  const t = useT();
  const name = label ?? t('post.emoji');
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" disabled={disabled} aria-label={name} title={name} className="shrink-0">
          <Smile aria-hidden className="size-5" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        aria-label={name}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onClosed();
        }}
        className="grid grid-cols-10"
      >
        {usual.map((emoji) => (
          <button
            key={emoji}
            type="button"
            onClick={() => {
              onPick(emoji);
              setIsOpen(false);
            }}
            className="size-8 rounded-md text-xl outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
          >
            {emoji}
          </button>
        ))}
      </PopoverContent>
    </Popover>
  );
}
