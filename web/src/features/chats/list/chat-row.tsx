import Link from 'next/link';
import { useLocale, useT } from '@/shared/lib/i18n/use-t';
import { timeAgo } from '@/shared/lib/time-ago';
import { cn } from '@/shared/lib/utils';
import { Avatar } from '@/shared/ui/avatar';
import type { ChatInList } from '../api';

// what stands in the list when there is no text
const kinds = { photo: 'chat.photo', post: 'chat.post', mention: 'chat.mention', voice: 'chat.voice', missed_call: 'chat.missedCall', missed_video_call: 'chat.missedVideoCall' } as const;

type Props = { chat: ChatInList; now: Date; isOpen: boolean; onOpen?: (username: string) => void };

export function ChatRow({ chat: { username, name, avatar, unread, last }, now, isOpen, onOpen }: Props) {
  const t = useT();
  const [locale] = useLocale();
  const createdAt = new Date(last.createdAt);
  const said = last.kind === 'text' || last.kind === 'story' || last.kind === 'note' ? last.text : (last.text ?? t(kinds[last.kind]));

  const content = (
    <>
      <Avatar username={username} link={avatar} className="size-12" />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={cn('truncate', unread && 'font-bold')}>{name || username}</span>{' '}
        <span className={cn('flex gap-2 text-sm', unread ? 'font-bold' : 'text-muted-foreground')}>
          <span className="truncate">
            {last.own && `${t('chat.you')} `}
            {said}
          </span>{' '}
          <time dateTime={last.createdAt} title={createdAt.toLocaleString(locale)} className="shrink-0">
            {timeAgo(createdAt, now, locale)}
          </time>
        </span>
      </span>
      {unread && (
        <span className="size-2.5 shrink-0 rounded-full bg-primary">
          <span className="sr-only">{t('chat.new')}</span>
        </span>
      )}
    </>
  );
  const className = cn('flex w-full items-center gap-3 px-4 py-2 text-left hover:bg-muted', isOpen && 'bg-muted');

  return onOpen ? (
    <button type="button" onClick={() => onOpen(username)} className={className}>
      {content}
    </button>
  ) : (
    <Link href={`/messages/${username}`} prefetch={false} aria-current={isOpen ? 'page' : undefined} className={className}>
      {content}
    </Link>
  );
}
