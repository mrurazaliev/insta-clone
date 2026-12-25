'use client';

import { Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useLocale, useT } from '@/shared/lib/i18n/use-t';
import { timeAgo } from '@/shared/lib/time-ago';
import { Avatar } from '@/shared/ui/avatar';
import { Button } from '@/shared/ui/button';
import { useAppDispatch } from '@/shared/store/hooks';
import { ChangeError } from '@/shared/ui/change-error';
import { toggleCommentLike, type Comment } from '../api';
import { CommentLike } from './comment-like';

type Props = {
  postId: string;
  comment: Comment;
  // one's own that was just sent: it comes into sight
  isNew: boolean;
  onAnswer: () => void;
  onDelete: () => void;
  // the answers to it
  children?: React.ReactNode;
};

// One comment: the name and the text go on in one line, its age and the number of its likes are below.
export function CommentItem({ postId, comment, isNew, onAnswer, onDelete, children }: Props) {
  const { author, authorAvatar, text, createdAt, likes, liked, mayDelete } = comment;
  const t = useT();
  const [locale] = useLocale();
  const [now] = useState(() => new Date());
  const date = new Date(createdAt);
  const dispatch = useAppDispatch();
  const [error, setError] = useState<unknown>();

  const row = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isNew) row.current?.scrollIntoView({ block: 'nearest' });
  }, [isNew]);

  const pressLike = async () => {
    setError(undefined);
    setError(await dispatch(toggleCommentLike(postId, comment)));
  };

  return (
    <li className="text-sm">
      <div ref={row} className="flex scroll-mt-16 scroll-mb-40 items-start gap-3 py-2 pr-1 pl-3">
        {/* the name beside it is the same link */}
        <Link href={`/${author}`} prefetch={false} tabIndex={-1} aria-hidden className="shrink-0">
          <Avatar username={author} link={authorAvatar} className="size-8" />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="wrap-anywhere">
            <Link href={`/${author}`} prefetch={false} className="rounded-sm font-semibold hover:underline">
              {author}
            </Link>{' '}
            <span className="whitespace-pre-wrap">{text}</span>
          </div>
          <div className="flex flex-wrap gap-x-3 text-xs text-muted-foreground">
            <time dateTime={createdAt} title={date.toLocaleString(locale)}>
              {timeAgo(date, now, locale)}
            </time>
            {likes > 0 && <span className="font-semibold">{t('story.likes', { n: likes })}</span>}
            <button type="button" onClick={onAnswer} aria-label={t('comment.answerTo', { name: author })} className="rounded-sm font-semibold hover:underline">
              {t('comment.answer')}
            </button>
          </div>
          <ChangeError error={error} failed="error.send" gone="post.unavailable" />
        </div>
        <div className="flex shrink-0">
          <CommentLike liked={liked} onPress={pressLike} />
          {mayDelete && (
            <Button variant="ghost" size="icon" aria-label={t('comment.delete')} title={t('comment.delete')} onClick={onDelete}>
              <Trash2 aria-hidden className="size-4" />
            </Button>
          )}
        </div>
      </div>
      {children}
    </li>
  );
}
