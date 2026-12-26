'use client';

import { useT } from '@/shared/lib/i18n/use-t';
import { cn } from '@/shared/lib/utils';
import { ChangeError } from '@/shared/ui/change-error';
import { WakingMessage } from '@/shared/ui/waking-message';
import type { Message } from '../api';
import { ReactionPicker } from './reaction-picker';
import { useReaction, type ChangeChat } from './use-reaction';

type Props = {
  message: Message;
  own: boolean;
  // not in a request: its sender would see it
  canReact: boolean;
  changeChat: ChangeChat;
  // the message was deleted before the reaction came
  onGone: (id: string) => void;
  // another button beside the message
  action?: React.ReactNode;
  // what is reacted to
  children: React.ReactNode;
};

const chip = 'rounded-full border bg-background px-2 py-0.5 text-sm';

// A message with the button for a reaction beside it and the reactions under it. One's own is a button that removes it.
export function Reactions({ message, own, canReact, changeChat, onGone, action, children }: Props) {
  const t = useT();
  const { mine, others, react, isIdle, waking, error } = useReaction(message, changeChat, onGone);

  return (
    <>
      <div className={cn('flex max-w-full items-center gap-1', own && 'flex-row-reverse')}>
        <div className={cn('flex min-w-0 flex-col gap-1', own ? 'items-end' : 'items-start')}>{children}</div>
        {canReact && <ReactionPicker mine={mine} disabled={!isIdle} onPick={react} />}
        {action}
      </div>
      {(mine || others.length > 0) && (
        <div className="flex gap-1">
          {others.map(({ author, emoji }) => (
            <span key={author} className={chip}>
              <span className="sr-only">{author} </span>
              {emoji}
            </span>
          ))}
          {mine && (
            <button
              type="button"
              aria-pressed
              aria-label={`${t('chat.react')} ${mine}`}
              disabled={!isIdle}
              onClick={() => void react(mine)}
              className={cn(chip, 'border-primary outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring')}
            >
              {mine}
            </button>
          )}
        </div>
      )}
      {waking && <WakingMessage className="text-sm" />}
      <ChangeError error={error} failed="error.save" />
    </>
  );
}
