import Link from 'next/link';
import { useLocale, useT } from '@/shared/lib/i18n/use-t';
import { timeAgo } from '@/shared/lib/time-ago';
import { cn } from '@/shared/lib/utils';
import type { ChatInList } from '../api';

// what stands in the list instead of a text
const kinds = { photo: 'chat.photo', post: 'chat.post', mention: 'chat.mention' } as const;

export function ChatRow({ chat: { username, unread, last }, now }: { chat: ChatInList; now: Date }) {
  const t = useT();
  const [locale] = useLocale();
  const createdAt = new Date(last.createdAt);
  const said = last.kind === 'text' || last.kind === 'story' ? last.text : t(kinds[last.kind]);

  return (
    <Link href={`/messages/${username}`} prefetch={false} className="flex items-center gap-3 rounded-lg px-4 py-3 hover:bg-muted">
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={cn('truncate', unread && 'font-bold')}>{username}</span>{' '}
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
    </Link>
  );
}
