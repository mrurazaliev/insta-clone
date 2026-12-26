'use client';

import Link from 'next/link';
import { useOpenStories } from '@/features/stories/viewer/viewer-provider';
import { useLocale, useT } from '@/shared/lib/i18n/use-t';
import { timeAgo } from '@/shared/lib/time-ago';
import { Avatar } from '@/shared/ui/avatar';
import type { Notification } from '../api';
import type { Group } from '../groups';
import { FollowBack } from './follow-back';

// `starts` is the group that begins with this row
type Props = { notification: Notification; starts?: Group; me: string; isNew: boolean; now: Date };

const ofStory = ['storyLike', 'storyComment'];
const wholeRow = 'after:absolute after:inset-0 after:rounded-lg';

// Who did what, when and with what. The whole row opens what it is about, the name and the avatar open the person.
export function NotificationRow({ notification, starts, me, isNew, now }: Props) {
  const { kind, username, avatar, createdAt, text, postId, photo, available, follow } = notification;
  const t = useT();
  const [locale] = useLocale();
  const openStories = useOpenStories(me);
  const isStory = ofStory.includes(kind);
  const isCall = kind === 'missedCall' || kind === 'missedVideoCall';
  const isChat = isCall || kind === 'messageRequest' || kind === 'mention';
  const what = t(`notification.${kind}`);

  return (
    <li>
      {starts && <h2 className="px-2 pt-4 pb-1 font-semibold">{t(`notification.${starts}`)}</h2>}
      <div className="relative flex items-center gap-3 rounded-lg p-2 hover:bg-muted">
        {/* the name beside it is the same link */}
        <Link href={`/${username}`} prefetch={false} tabIndex={-1} aria-hidden className="relative z-10 shrink-0">
          <Avatar username={username} link={avatar} className="size-11" />
        </Link>
        <div className="min-w-0 flex-1 text-sm wrap-anywhere">
          {isNew && <span className="sr-only">{t('notification.isNew')} </span>}
          <Link href={`/${username}`} prefetch={false} className="relative z-10 font-semibold hover:underline">
            {username}
          </Link>
          {isCall ? ': ' : ' '}
          {isChat && (
            <Link href={`/messages/${username}`} prefetch={false} className={wholeRow}>
              {what}
            </Link>
          )}
          {postId && (
            <Link href={`/p/${postId}`} prefetch={false} className={wholeRow}>
              {what}
            </Link>
          )}
          {/* above the list, so «Back» returns to it */}
          {isStory && available && (
            <button type="button" onClick={openStories} className={wholeRow}>
              {what}
            </button>
          )}
          {(kind === 'follow' || !available) && what}
          {text && <span className="text-foreground"> {text}</span>}{' '}
          <time dateTime={createdAt} className="whitespace-nowrap text-muted-foreground">
            {timeAgo(new Date(createdAt), now, locale)}
          </time>
          {!available && <p className="text-muted-foreground">{t(isStory ? 'story.unavailable' : 'notification.unavailable')}</p>}
        </div>
        {photo && (
          // eslint-disable-next-line @next/next/no-img-element -- a private link for 15 minutes: Next.js cannot prepare it
          <img src={photo} alt="" loading="lazy" className="size-11 shrink-0 rounded-md bg-muted object-cover" />
        )}
        {follow && (
          <div className="relative z-10">
            <FollowBack username={username} state={follow} />
          </div>
        )}
        {isNew && <span aria-hidden className="size-2 shrink-0 rounded-full bg-primary" />}
      </div>
    </li>
  );
}
