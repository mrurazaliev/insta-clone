import { PhoneMissed } from 'lucide-react';
import { memo } from 'react';
import { useLocale, useT } from '@/shared/lib/i18n/use-t';
import { timeAgo } from '@/shared/lib/time-ago';
import { cn } from '@/shared/lib/utils';
import type { Message } from '../api';
import { VoiceInChat } from '../voice/voice-in-chat';
import { DeleteMessage } from './delete-message';
import { ChatPicture } from './chat-picture';
import { PostInChat } from './post-in-chat';
import { Reactions } from './reactions';
import { StoryInChat } from './story-in-chat';
import type { ChangeChat } from './use-reaction';

type Props = { message: Message; own: boolean; isSeen: boolean; canReact: boolean; minute: number; changeChat: ChangeChat; onGone: (id: string) => void };

// One message: one's own stands at the right. `minute` is the time now, in minutes: the chat is not drawn anew more often.
export const MessageView = memo(function MessageView({ message, own, isSeen, canReact, minute, changeChat, onGone }: Props) {
  const t = useT();
  const [locale] = useLocale();
  const createdAt = new Date(message.createdAt);

  return (
    <li className={cn('flex max-w-[80%] flex-col gap-1 py-1', own ? 'items-end self-end' : 'items-start self-start')}>
      <span className="sr-only">{message.author}</span>
      <Reactions
        message={message}
        own={own}
        canReact={canReact}
        changeChat={changeChat}
        onGone={onGone}
        action={own && <DeleteMessage id={message.id} changeChat={changeChat} />}
      >
        {message.photo && <ChatPicture messageId={message.id} author={message.author} photo={message.photo} />}
        {message.voice && <VoiceInChat messageId={message.id} voice={message.voice} own={own} />}
        {message.kind === 'post' && <PostInChat messageId={message.id} post={message.post ?? null} />}
        {(message.kind === 'story' || message.kind === 'mention') && <StoryInChat message={message} />}
        {message.kind === 'note' && (
          <span className="flex max-w-full flex-col gap-0.5 px-1 text-xs text-muted-foreground">
            {t('chat.aboutNote')}
            <span className="w-max max-w-full rounded-2xl border px-2.5 py-1 wrap-anywhere">{message.note}</span>
          </span>
        )}
        {(message.kind === 'missed_call' || message.kind === 'missed_video_call') && (
          <p className="flex items-center gap-2 rounded-2xl bg-muted px-3 py-2">
            <PhoneMissed aria-hidden className="size-4 shrink-0 text-danger" />
            {t(message.kind === 'missed_call' ? 'chat.missedCall' : 'chat.missedVideoCall')}
          </p>
        )}
        {message.text !== null && (
          <p
            className={cn(
              'rounded-2xl px-3 py-2 wrap-anywhere whitespace-pre-wrap',
              own ? 'bg-primary text-primary-foreground' : 'bg-muted',
            )}
          >
            {message.text}
          </p>
        )}
      </Reactions>
      <time dateTime={message.createdAt} title={createdAt.toLocaleString(locale)} className="px-1 text-xs text-muted-foreground">
        {timeAgo(createdAt, new Date(minute * 60_000), locale)}
      </time>
      {isSeen && <span className="px-1 text-xs text-muted-foreground">{t('chat.seen')}</span>}
    </li>
  );
});
